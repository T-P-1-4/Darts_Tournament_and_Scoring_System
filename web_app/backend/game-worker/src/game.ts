import { DurableObject } from 'cloudflare:workers';
import { rejectBadSocket, type Env } from './env';
import { MatchSession, type Command, type MatchSetup } from './match-session';

//   WS /api/games/:matchId/ws      one route for challenge games and (later) tournament games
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
  playerId: string
): Promise<Response> {
  const bad = rejectBadSocket(request, env);
  if (bad) return bad;

  const headers = new Headers(request.headers);
  headers.set('x-player-id', playerId);   // set by the worker, the client can not choose who it is
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(matchId)).fetch(new Request(request, { headers }));
}

const commandKey = (seq: number) => `c:${String(seq).padStart(6, '0')}`;

/**
 * One instance per match, the source of truth is the command log in the Durable Objects
 * own storage. D1 gets a copy of the match (as JSON) at the start and after every leg.
 */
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
    if (this.setup) throw new Error('Match already exists.');
    await this.ctx.storage.put('setup', setup);
    this.setup = setup;
    this.session = new MatchSession(setup);
    await this.saveToD1();
  }

  async fetch(request: Request): Promise<Response> {
    const { setup } = this;
    if (!setup) return new Response('Unknown match', { status: 404 });

    const playerId = request.headers.get('x-player-id');
    const me = [setup.participantA, setup.participantB].find((p) => p.playerId === playerId);
    // tournament games later, a referee / board owner connects with `you: null` (and enter for both)
    if (!me) return new Response('Not a participant of this match', { status: 403 });

    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [me.participantId]);
    pair[1].send(
      JSON.stringify({
        type: 'sync',
        matchId: setup.matchId,
        tournamentId: null,
        config: { gameMode: setup.gameMode },
        participantA: setup.participantA,
        participantB: setup.participantB,
        you: me.participantId,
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
      if (!this.session) throw new Error('Das Spiel existiert nicht mehr.');   // cancelled
      if (msg.type === 'cancel') {
        await this.cancelMatch(ws, requestId);
        return;
      }
      if (msg.type !== 'command') return;

      const command = msg.command as Command;
      this.authorize(this.ctx.getTags(ws)[0], command);

      const events = this.session!.apply(command);   // throws if illegal -> nothing is stored
      const seq = this.commands.length + 1;
      this.commands.push({ seq, command });
      await this.ctx.storage.put(commandKey(seq), command);

      const applied = { type: 'applied', seq, command };
      ws.send(JSON.stringify({ ...applied, requestId }));
      for (const peer of this.ctx.getWebSockets()) {
        if (peer !== ws) peer.send(JSON.stringify(applied));
      }

      if (events.some((e) => e.type === 'LegFinished')) await this.saveToD1();
    } catch (e) {
      ws.send(JSON.stringify({ type: 'rejected', requestId, reason: e instanceof Error ? e.message : String(e) }));
    }
  }

  // Either player may cancel at any time (no turn check), but not a finished match
  // A cancelled matchs row in D1 and the storage of this object are deleted
  private async cancelMatch(ws: WebSocket, requestId?: string): Promise<void> {
    if (this.cancelling) return;   // the opponent cancelled at the same moment, that one answers both
    if (this.session!.isFinished) throw new Error('Das Match ist bereits beendet.');

    this.cancelling = true;
    try {
      await this.deleteFromD1();
    } catch (e) {
      this.cancelling = false;
      throw e;
    }

    const message = { type: 'cancelled', by: this.ctx.getTags(ws)[0] };
    ws.send(JSON.stringify({ ...message, requestId }));
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) peer.send(JSON.stringify(message));
    }

    // nothing left to remember
    this.setup = undefined;
    this.session = undefined;
    this.commands = [];
    await this.ctx.storage.deleteAll();
    for (const peer of this.ctx.getWebSockets()) peer.close(1000, 'cancelled');
  }

  // only the player whose turn it is may enter, undo only for the player who entered the last visit
  private authorize(participantId: string, command: Command): void {
    const { leg } = this.session!;

    if (command?.type === 'undo') {
      if (leg.visitList.at(-1)?.participantId !== participantId) {
        throw new Error('Nur dein eigener letzter Wurf kann zurückgenommen werden.');
      }
    } else if (leg.activePlayer() !== participantId) {
      throw new Error('Du bist nicht am Zug.');
    }
  }

  private async saveToD1(): Promise<void> {
    const { setup, session } = this;
    if (!setup || !session) return;

    try {
      await this.env.DB.prepare(
        `INSERT INTO games (match_id, status, player_a_id, player_b_id, data, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(match_id) DO UPDATE SET status = ?2, data = ?5, updated_at = ?6`
      )
        .bind(
          setup.matchId,
          session.isFinished ? 'FINISHED' : 'RUNNING',
          setup.participantA.playerId,
          setup.participantB.playerId,
          JSON.stringify({ setup, commands: this.commands }),
          Date.now()
        )
        .run();
    } catch (e) {
      // the Durable Object keeps the truth, the next leg writes the row again
      console.error('D1 save failed', e);
    }
  }

  private async deleteFromD1(): Promise<void> {
    await this.env.DB.prepare('DELETE FROM games WHERE match_id = ?1').bind(this.setup!.matchId).run();
  }
}