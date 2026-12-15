// The routes of the api, handlers for /tournaments/
import {
  BoardId,
  MatchId,
  MatchConfig,
  ParticipantId,
  type PlayerId,
  Tournament,
  TournamentId,
  TournamentParticipant,
  TournamentSettings,
  TournamentStatus,
} from 'domain-lib'; 
import { type Ctx, HttpError, deleteGames, dispatch, load, mutate } from './store.js';
import { boardView, view } from './view.js';

// helpers

export const need = (c: Ctx): PlayerId => {
  if (!c.viewer) throw new HttpError(401, 'Login required');
  return c.viewer;
};

const body = (c: Ctx): Promise<any> =>
  c.request.json().catch(() => {
    throw new HttpError(400, 'Invalid JSON');
  });

const date = (value: unknown): Date => {
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Invalid date');
  return d;
};

// settings from the request, everything that is missing 
const settingsFrom = (b: any, base: TournamentSettings): TournamentSettings =>
  TournamentSettings.create({
    format: b.format ?? base.format,
    groupSize: b.groupSize ?? base.groupSize,
    groupMatchConfig: MatchConfig.create({ gameMode: b.groupGameMode ?? base.groupMatchConfig.gameMode }),
    groupReturnRound: b.groupReturnRound ?? base.groupReturnRound,
    advancingCount: b.advancingCount ?? base.advancingCount,
    koMatchConfig: MatchConfig.create({ gameMode: b.koGameMode ?? base.koMatchConfig.gameMode }),
    useReferee: b.useReferee ?? base.useReferee,
  });

// logged in player, the name of the participant is the username from the access-worker
async function selfParticipant(c: Ctx): Promise<TournamentParticipant> {
  const playerId = need(c);
  const usernames = await c.env.ACCESS.getUsernames([playerId]);
  return TournamentParticipant.create({ playerName: usernames[playerId] ?? 'Player', playerId });
}

// change the tournament and answer with the new view
async function run(
  c: Ctx,
  change: (t: Tournament) => void,
  render: (t: Tournament) => unknown = (t) => view(t, c.viewer),
  status = 200,
): Promise<Response> {
  const t = await mutate(c.env, c.params[0] as string, change);
  return Response.json(render(t), { status });
}

// max participants belong to the details, the settings are only written if they really changed
// (while running the domain only allows the KO settings, so unchanged settings must not be sent)
function applySettings(t: Tournament, host: PlayerId, b: any): void {
  if (b.maxParticipants !== undefined) t.updateDetails(host, { maxParticipants: b.maxParticipants });
  const next = settingsFrom(b, t.settings);
  if (JSON.stringify(next.toSnapshot()) !== JSON.stringify(t.settings.toSnapshot())) t.updateSettings(host, next);
}

const lifecycle: Record<string, (t: Tournament, host: PlayerId) => void> = {
  start: (t, host) => t.startTournament(host),
  knockout: (t, host) => t.startKnockoutStage(host),
  end: (t, host) => t.endTournament(host),
  cancel: (t, host) => t.cancelTournament(host),
};

// routes 

type Handler = (c: Ctx) => Promise<Response>;

export const routes: [string, RegExp, Handler][] = [
  // the frontend creates the id, the creator becomes the host (only the last 2 tournaments of a host are kept,
  // the games of the older ones are deleted in the game-worker)
  ['POST', /^\/tournaments$/, async (c) => {
    const host = need(c);
    const b = await body(c);
    const t = Tournament.create({
      tournamentId: TournamentId.create(b.tournamentId),
      host,
      name: String(b.name ?? ''),
      address: b.address ?? undefined,
      scheduledStart: b.scheduledStart ? date(b.scheduledStart) : undefined,
      settings: settingsFrom(b.settings ?? {}, TournamentSettings.default()),
      maxParticipants: b.maxParticipants,
    });
    let removed: string[] = [];
    try {
      const [, deleted] = await c.env.DB.batch<{ id: string }>([
        c.env.DB.prepare('INSERT INTO tournaments (id, host, status, created_at, data) VALUES (?, ?, ?, ?, ?)').bind(
          t.tournamentId, host, t.status, Date.now(), JSON.stringify(t.toSnapshot()),
        ),
        c.env.DB.prepare(
          'DELETE FROM tournaments WHERE host = ?1 AND id NOT IN (SELECT id FROM tournaments WHERE host = ?1 ORDER BY created_at DESC LIMIT 2) RETURNING id',
        ).bind(host),
      ]);
      removed = (deleted?.results ?? []).map((r) => r.id);
    } catch (error) {
      if (/UNIQUE|constraint/i.test(String(error))) throw new HttpError(409, 'Tournament id already exists');
      throw error;
    }
    await deleteGames(c.env, removed);   // the games of the tournaments that were pushed out
    return Response.json(view(t, host), { status: 201 });
  }],

  ['GET', /^\/tournaments\/([^/]+)$/, async (c) => Response.json(view(await load(c.env, c.params[0] as string), c.viewer))],

  // name, address, start and max participants (every field is optional) 
  ['PUT', /^\/tournaments\/([^/]+)$/, async (c) => {
    const host = need(c);
    const b = await body(c);
    return run(c, (t) =>
      t.updateDetails(host, {
        name: b.name,
        address: b.address,
        scheduledStart: b.scheduledStart === undefined ? undefined : b.scheduledStart ? date(b.scheduledStart) : null,
        maxParticipants: b.maxParticipants,
      }),
    );
  }],

  ['PUT', /^\/tournaments\/([^/]+)\/settings$/, async (c) => {
    const host = need(c);
    const b = await body(c);
    return run(c, (t) => applySettings(t, host, b));
  }],

  ['PUT', /^\/tournaments\/([^/]+)\/matches\/([^/]+)\/result$/, async (c) => {
    const host = need(c);
    const b = await body(c);
    return run(c, (t) => t.setMatchWinner(host, MatchId.create(c.params[1] as string), ParticipantId.create(b.winnerId)));
  }],

  ['POST', /^\/tournaments\/([^/]+)\/(start|knockout|end|cancel)$/, (c) => {
    const host = need(c);
    return run(c, (t) => lifecycle[c.params[1] as string]?.(t, host));
  }],

  // Registration: logged in players register themselves, players without account use a name for tournament
  // After the start only the host adds participants (domain: only while the group stage is running)
  ['POST', /^\/tournaments\/([^/]+)\/participants$/, async (c) => {
    const b = await body(c);
    const asGuest = typeof b.playerName === 'string';
    const participant = asGuest
      ? TournamentParticipant.create({ playerName: b.playerName })
      : await selfParticipant(c);
    return run(c, (t) => {
      const isHost = c.viewer !== null && c.viewer === t.host;
      if (asGuest && c.viewer && !isHost) throw new HttpError(403, 'Logged in players register themselves');
      if (t.status !== TournamentStatus.REGISTRATION && !isHost) throw new HttpError(403, 'Registration is closed');
      // in the registration everybody may join, afterwards the host was checked above
      t.addParticipant(c.viewer ?? t.host, participant);
    }, undefined, 201);
  }],

  // registration: removed, running: all open matches are lost (domain)
  ['DELETE', /^\/tournaments\/([^/]+)\/participants\/([^/]+)$/, (c) => {
    const actor = need(c);
    return run(c, (t) => t.removeParticipant(actor, ParticipantId.create(c.params[1] as string)));
  }],

  // Board device: asks to join with its own id and a typed in number, the host has to accept
  // The host's own devices are accepted right away
  ['POST', /^\/tournaments\/([^/]+)\/boards$/, async (c) => {
    const b = await body(c);
    const boardId = BoardId.create(b.boardId);
    return run(c, (t) => {
      if (t.boards.some((x) => x.boardId === boardId)) return; // device is back
      if (c.viewer !== null && c.viewer === t.host) t.addBoard(c.viewer, boardId, b.number);
      else t.requestBoard(boardId, b.number);
    }, (t) => boardView(t, boardId), 201);
  }],

  ['GET', /^\/tournaments\/([^/]+)\/boards\/([^/]+)$/, async (c) =>
    Response.json(boardView(await load(c.env, c.params[0] as string), BoardId.create(c.params[1] as string)))],

  ['POST', /^\/tournaments\/([^/]+)\/boards\/([^/]+)\/accept$/, (c) => {
    const host = need(c);
    return run(c, (t) => t.acceptBoard(host, BoardId.create(c.params[1] as string)));
  }],

  ['PUT', /^\/tournaments\/([^/]+)\/boards\/([^/]+)$/, async (c) => {
    const host = need(c);
    const b = await body(c);
    return run(c, (t) => t.changeBoardNumber(host, BoardId.create(c.params[1] as string), b.number));
  }],

  ['DELETE', /^\/tournaments\/([^/]+)\/boards\/([^/]+)$/, (c) => {
    const host = need(c);
    return run(c, (t) => t.removeBoard(host, BoardId.create(c.params[1] as string)));
  }],

  // host send the scheduled matches to the game-worker again (e.g. after a failed call)
  ['POST', /^\/tournaments\/([^/]+)\/resync$/, async (c) => {
    const host = need(c);
    const t = await load(c.env, c.params[0] as string);
    if (t.host !== host) throw new HttpError(403, 'Only the host may change the tournament');
    await dispatch(c.env, t.pendingMatchEvents());
    return new Response(null, { status: 204 });
  }],
];