import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import type { MatchScheduled } from 'domain-lib';
import { DELETED_PLAYER_ID, DELETED_PLAYER_NAME, rejectBadSocket, type Env, type MatchMessage } from './env';
import { MatchSession, type Command, type MatchSetup } from './match-session';

//   WS /api/games/:matchId/ws      one route for challenge games and (later) tournament games
//                                  tournament games: the board device connects with ?boardId and enters for both players
//
//   client -> server  { type: 'command', requestId, command }
//                     { type: 'cancel', requestId }              any player, whether on turn or not
//   server -> client  { type: 'sync', matchId, config, participantA, participantB, you, commands }
//                     { type: 'applied', seq, command, requestId? }
//                     { type: 'rejected', requestId, reason }
//                     { type: 'cancelled', by, requestId? }     either player cancelled: the match is deleted, to both

export async function connectToGame(
  request: Request,
  env: Env,
  matchId: string,
  playerId: string | null,
  boardId: string | null = null,
): Promise<Response> {
  const bad = rejectBadSocket(request, env);
  if (bad) return bad;

  const headers = new Headers(request.headers);
  headers.delete('x-player-id');
  headers.delete('x-board-id');
  headers.delete('x-referee');
  headers.delete('x-board-number');
  if (playerId) headers.set('x-player-id', playerId);   // set by the worker, the client can not choose who it is
  if (boardId) headers.set('x-board-id', boardId);      // only checked for tournament games
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(matchId)).fetch(new Request(request, { headers }));
}

const commandKey = (seq: number) => `c:${String(seq).padStart(6, '0')}`;
const BOARD = 'board';   // tag of the board device of a tournament game, it enters for both players
const MAX_ONLINE_GAMES = 20;   // finished online games kept per challenger (player A), the oldest ones are deleted


// One instance per match, the source of truth is the command log in the Durable Objects
// own storage. D1 gets a copy of the match (as JSON) at the start and after every leg.
export class GameRoom extends DurableObject<Env> {
  private setup?: MatchSetup;
  private session?: MatchSession;
  private commands: { seq: number; command: Command }[] = [];
  private cancelling = false;   // a cancel is running or done

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    // (re)build the match after the object was evicted from memory
    ctx.blockConcurrencyWhile(async () => {
      this.setup = await ctx.storage.get<MatchSetup>('setup');
      if (!this.setup) return;

      this.session = new MatchSession(this.setup);
      const stored = await ctx.storage.list<Command>({ prefix: 'c:' });
      for (const [key, command] of stored) {
        this.session.apply(command);
        this.commands.push({ seq: Number(key.slice(2)), command });
      }
    });
  }

  // Called by the worker after a challenge was accepted (RPC)
  async init(setup: MatchSetup): Promise<void> {
    if (this.setup) {
      if (!setup.tournament) throw new Error('Match already exists.');
      await this.moveToBoard(setup.tournament);   // resync (same board: nothing happens) or board change
      return;
    }
    await this.ctx.storage.put('setup', setup);
    this.setup = setup;
    this.session = new MatchSession(setup);
    await this.saveToD1();
    if (!setup.tournament) await this.pruneOldGames(setup.participantA.playerId);
  }

  // Keeps the newest MAX_ONLINE_GAMES online games of a challenger, older ones are deleted
  private async pruneOldGames(playerId: string): Promise<void> {
    try {
      const { results } = await this.env.DB.prepare(
        `DELETE FROM games
         WHERE player_a_id = ?1 AND tournament_id IS NULL
           AND match_id NOT IN (
             SELECT match_id FROM games
             WHERE player_a_id = ?1 AND tournament_id IS NULL
             ORDER BY updated_at DESC LIMIT ?2)
         RETURNING match_id`
      )
        .bind(playerId, MAX_ONLINE_GAMES)
        .all<{ match_id: string }>();

      for (const { match_id } of results) {
        try {
          await this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(match_id)).purge();
        } catch (e) {
          console.error('purge failed', match_id, e);
        }
      }
    } catch (e) {
      console.error('prune old games failed', e);
    }
  }

  // Called by pruneOldGames (RPC): the D1 row is already deleted, this empties the object itself
  async purge(): Promise<void> {
    await this.wipe('deleted');
  }

  // the account of a player was deleted, the player is replaced by the "deleted player".
  async anonymize(matchId: string, playerId: string): Promise<void> {
    const { setup } = this;
    if (!setup) {   // only a row without its object is left
      await this.env.DB.prepare('DELETE FROM games WHERE match_id = ?1').bind(matchId).run();
      return;
    }

    const hide = <P extends { playerId: string | null; displayName: string }>(p: P): P =>
      p.playerId === playerId ? { ...p, playerId: DELETED_PLAYER_ID, displayName: DELETED_PLAYER_NAME } : p;
    const next = {
      ...setup,
      participantA: hide(setup.participantA),
      participantB: hide(setup.participantB),
      referee: setup.referee ? hide(setup.referee) : setup.referee
    };

    if (!setup.tournament) {
      const noOneLeft =
        next.participantA.playerId === DELETED_PLAYER_ID && next.participantB.playerId === DELETED_PLAYER_ID;
      if (noOneLeft || !this.session?.isFinished) {
        await this.closeMatch('system');
        return;
      }
    }

    // build the session first: a setup that is rejected here must not end up in the storage of the object
    const session = new MatchSession(next);
    for (const { command } of this.commands) session.apply(command);

    await this.ctx.storage.put('setup', next);
    this.setup = next;
    this.session = session;

    await this.env.DB.prepare('UPDATE games SET player_a_id = ?2, player_b_id = ?3, data = ?4 WHERE match_id = ?1')
      .bind(matchId, next.participantA.playerId, next.participantB.playerId, this.snapshotData())
      .run();
  }

  private async moveToBoard(next: NonNullable<MatchSetup['tournament']>): Promise<void> {
    const current = this.setup?.tournament;
    if (!this.setup || !current || current.boardId === next.boardId) return;
    if (this.session?.isFinished) return;

    this.setup = { ...this.setup, tournament: next };
    await this.ctx.storage.put('setup', this.setup);

    this.session = new MatchSession(this.setup);
    for (const { command } of this.commands) this.session.apply(command);

    for (const ws of this.ctx.getWebSockets(BOARD)) ws.close(1000, 'board changed');

    await this.saveToD1();
  }

  async fetch(request: Request): Promise<Response> {
    const { setup } = this;
    if (!setup) return new Response('Unknown match', { status: 404 });

    const playerId = request.headers.get('x-player-id');
    const me = playerId ? [setup.participantA, setup.participantB].find((p) => p.playerId === playerId) : undefined;
    // tournament games: the board device connects with its boardId and `you: null` (and enter for both)
    const boardId = request.headers.get('x-board-id');
    const isBoard = !!setup.tournament && !!boardId && boardId === setup.tournament.boardId;
    if (!me && !isBoard) return new Response('Not a participant of this match', { status: 403 });

    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [isBoard ? BOARD : me!.participantId]);
    pair[1].send(
      JSON.stringify({
        type: 'sync',
        matchId: setup.matchId,
        tournamentId: setup.tournament?.tournamentId ?? null,
        boardNumber: setup.tournament?.boardNumber ?? null,
        referee: setup.referee ?? null,
        config: { gameMode: setup.gameMode },
        participantA: setup.participantA,
        participantB: setup.participantB,
        you: isBoard ? null : me!.participantId,
        commands: this.commands
      })
    );
    return new Response(null, { status: 101, webSocket: pair[0] });
  }


  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    let requestId: string | undefined;

    try {
      const msg = JSON.parse(String(raw));
      requestId = msg.requestId;

      if (!this.session) {
        throw new Error('Das Spiel existiert nicht mehr.');
      }

      if (msg.type === 'cancel') {
        await this.cancelMatch(ws, requestId);
        return;
      }

      if (msg.type !== 'command') return;

      const command = msg.command as Command;
      this.authorize(this.ctx.getTags(ws)[0], command);

      const events = this.session.apply(command);

      const seq = this.commands.length + 1;
      this.commands.push({ seq, command });

      await this.ctx.storage.put(commandKey(seq), command);

      const applied = { type: 'applied', seq, command };

      ws.send(JSON.stringify({ ...applied, requestId }));

      for (const peer of this.ctx.getWebSockets()) {
        if (peer !== ws) peer.send(JSON.stringify(applied));
      }

      if (events.some((e) => e.type === 'LegFinished')) {
        await this.saveToD1();
      }

      await this.notifyTournament(seq);

    } catch (e) {
      ws.send(JSON.stringify({
        type: 'rejected',
        requestId,
        reason: e instanceof Error ? e.message : String(e)
      }));
    }
  }


  // Either player may cancel at any time (no turn check), but not a finished match
  // A cancelled matchs row in D1 and the storage of this object are deleted
  private async cancelMatch(ws: WebSocket, requestId?: string): Promise<void> {
    if (this.cancelling) return;   // the opponent cancelled at the same moment, that one answers both
    if (this.setup?.tournament) throw new Error('Tournament Games cannot get cancelled.');
    if (this.session!.isFinished) throw new Error('Match is already Finished.');

    await this.closeMatch(this.ctx.getTags(ws)[0], ws, requestId);
  }

  // Called by the tournament-worker (MatchForfeited): a withdrawn participant lost the match
  async cancelByTournament(): Promise<void> {
    if (!this.setup || this.cancelling) return;
    if (this.session?.isFinished) return;   // a finished match keeps its result
    await this.closeMatch('tournament');
  }

  private async closeMatch(by: string, ws?: WebSocket, requestId?: string): Promise<void> {
    this.cancelling = true;
    try {
      await this.deleteFromD1();
    } catch (e) {
      this.cancelling = false;
      throw e;
    }

    const message = { type: 'cancelled', by };
    ws?.send(JSON.stringify({ ...message, requestId }));
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) peer.send(JSON.stringify(message));
    }

    await this.wipe('cancelled');
  }

  // nothing left to remember: memory, storage, alarm and open sockets
  private async wipe(reason: string): Promise<void> {
    this.setup = undefined;
    this.session = undefined;
    this.commands = [];
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.deleteAlarm();
    for (const peer of this.ctx.getWebSockets()) peer.close(1000, reason);
  }

  // only the player whose turn it is may enter, undo only for the player who entered the last visit
  private authorize(participantId: string, command: Command): void {
    if (participantId === BOARD) return;   // the board device of a tournament game enters for both players
    const { leg } = this.session!;

    if (command?.type === 'undo') {
      if (leg.visitList.at(-1)?.participantId !== participantId) {
        throw new Error('Only the own last visit can be undone in online matches.');
      }
    } else if (leg.activePlayer() !== participantId) {
      throw new Error('Not your turn.');
    }
  }

  private async saveToD1(): Promise<void> {
    const { setup, session } = this;
    if (!setup || !session) return;

    const { tournament } = setup;

    try {
      await this.env.DB.prepare(
        `INSERT INTO games (match_id, status, player_a_id, player_b_id, tournament_id, board_number, data, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(match_id) DO UPDATE SET status = ?2, board_number = ?6, data = ?7, updated_at = ?8`
      )
        .bind(
          setup.matchId,
          session.isFinished ? 'FINISHED' : 'RUNNING',
          setup.participantA.playerId,
          setup.participantB.playerId,
          tournament?.tournamentId ?? null,
          tournament?.boardNumber ?? null,
          this.snapshotData(),
          Date.now()
        )
        .run();
    } catch (e) {
      // the Durable Object keeps the truth, the next leg writes the row again
      console.error('D1 save failed', e);
    }
  }

  // the copy of the match for D1 (the tournament is reduced to the ids the games list needs)
  private snapshotData(): string {
    const { setup, commands } = this;
    const { tournament } = setup!;
    const copy = { ...setup, tournament: tournament && { tournamentId: tournament.tournamentId, boardNumber: tournament.boardNumber } };
    return JSON.stringify({ setup: copy, commands });
  }

  private async deleteFromD1(): Promise<void> {
    await this.env.DB.prepare('DELETE FROM games WHERE match_id = ?1').bind(this.setup!.matchId).run();
  }

  // Tournament games: the first input starts the match, the last leg finishes it.
  // Both go to the tournament-worker through the queue match-events (never throws, the input is already stored)

  private async notifyTournament(seq: number): Promise<void> {
    const { setup, session } = this;

    if (!setup?.tournament || !session) return;

    const { tournamentId } = setup.tournament;
    const { matchId } = setup;

    try {
      if (seq === 1) {
        console.log('[Game] Sending MatchStarted:', matchId);

        await this.sendToTournament({
          type: 'MatchStarted',
          tournamentId,
          matchId
        });
      }

      if (session.isFinished) {
        // MatchFinished is recorded in the match itself, apply() only returns the events of the leg
        const events = session.match.pullDomainEvents();
        console.log('[TOURNAMENT NOTIFY] Domain events:', events);

        const finished = events.find((e) => e.type === 'MatchFinished');
        if (finished?.type === 'MatchFinished') {
          console.log('[Game] Sending MatchFinished:', {
            matchId,
            winnerId: finished.winnerId,
            result: finished.result
          });

          await this.sendToTournament({
            type: 'MatchFinished',
            tournamentId,
            matchId,
            winnerId: finished.winnerId,
            result: finished.result
          });
        }
      }
    } catch (e) {
      console.error('tournament notify failed', e);
    }
  }


  // if the queue is not reachable the message is kept and sent again by the alarm
  private async sendToTournament(message: MatchMessage): Promise<void> {
    try {
      await this.env.MATCH_EVENTS.send(message);
    } catch (e) {
      console.error('match event failed', e);
      const pending = (await this.ctx.storage.get<MatchMessage[]>('pending')) ?? [];
      await this.ctx.storage.put('pending', [...pending, message]);
      await this.ctx.storage.setAlarm(Date.now() + 30_000);
    }
  }

  async alarm(): Promise<void> {
    const pending = (await this.ctx.storage.get<MatchMessage[]>('pending')) ?? [];
    const failed: MatchMessage[] = [];
    for (const message of pending) {
      try {
        await this.env.MATCH_EVENTS.send(message);
      } catch {
        failed.push(message);
      }
    }

    if (failed.length === 0) {
      await this.ctx.storage.delete('pending');
    } else {
      await this.ctx.storage.put('pending', failed);
      await this.ctx.storage.setAlarm(Date.now() + 60_000);
    }
  }
}

// Called by the tournament-worker (service binding GAME, entrypoint GameRpc)
export class GameRpc extends WorkerEntrypoint<Env> {
  // MatchScheduled: creates the game of the match for its board
  async createTournamentMatch(event: MatchScheduled): Promise<void> {
    const dto = (p: MatchScheduled['participantA']) => ({
      participantId: p.participantId,
      playerId: p.playerId,
      displayName: p.playerName
    });

    await this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(event.matchId)).init({
      matchId: event.matchId,
      gameMode: event.gameMode,
      participantA: dto(event.participantA),
      participantB: dto(event.participantB),
      referee: event.referee ? dto(event.referee) : null,
      tournament: { tournamentId: event.tournamentId, boardId: event.boardId, boardNumber: event.boardNumber }
    });
  }

  // MatchForfeited: a withdrawn participant lost the match, the game is not played anymore
  async cancelTournamentMatch(matchId: string): Promise<void> {
    await this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(matchId)).cancelByTournament();
  }

  // The tournament was deleted: all its games (running or finished) are removed, in the Durable Objects and in D1.
  async deleteTournamentGames(tournamentId: string): Promise<void> {
    const { results } = await this.env.DB.prepare('SELECT match_id FROM games WHERE tournament_id = ?1')
      .bind(tournamentId)
      .all<{ match_id: string }>();

    for (const { match_id } of results) {
      await this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(match_id)).purge();
    }
    await this.env.DB.prepare('DELETE FROM games WHERE tournament_id = ?1').bind(tournamentId).run();
  }

  // The account of a player was deleted (PlayerDeleted, forwarded by the tournament-worker)
  async deletePlayer(playerId: string): Promise<void> {
    await this.env.DB.prepare('DELETE FROM challenges WHERE challenger_id = ?1').bind(playerId).run();

    const { results } = await this.env.DB.prepare(
      `SELECT match_id FROM games
       WHERE player_a_id = ?1 OR player_b_id = ?1 OR json_extract(data, '$.setup.referee.playerId') = ?1`
    )
      .bind(playerId)
      .all<{ match_id: string }>();

    // one broken game must not stop the others, the failures are thrown at the end so the queue repeats the message
    const failed: string[] = [];
    let cause = '';
    for (const { match_id } of results) {
      try {
        await this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(match_id)).anonymize(match_id, playerId);
      } catch (e) {
        console.error('anonymize failed', match_id, e);
        failed.push(match_id);
        cause ||= e instanceof Error ? e.message : String(e);
      }
    }
    if (failed.length > 0) {
      throw new Error(`Anonymizing failed for ${failed.length} of ${results.length} games, first error: ${cause}`);
    }
  }
}