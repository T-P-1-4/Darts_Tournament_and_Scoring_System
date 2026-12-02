import { DurableObject } from 'cloudflare:workers';
import { Challenge, ChallengeId, MatchConfig, ParticipantId, PlayerId } from 'domain-lib';
import { D1ChallengeRepository } from './challenge-repo';
import { json, rejectBadSocket, type Env } from './env';
import type { MatchSetup } from './match-session';

const CHALLENGE_TTL_MS = 60 * 60 * 1000;
const ID = '[0-9a-f-]{36}';

//   GET    /api/challenges               lobby (without my own challenges)
//   POST   /api/challenges               create
//   POST   /api/challenges/:id/accept    -> { matchId }
//   DELETE /api/challenges/:id           cancel (challenger only)
//   WS     /api/challenges/:id/ws        challenger waits for { type: 'accepted', matchId }

export async function handleChallenges(
  request: Request,
  env: Env,
  url: URL,
  me: string
): Promise<Response | null> {
  const repo = new D1ChallengeRepository(env.DB);

  if (url.pathname === '/api/challenges') {
    if (request.method === 'GET') return list(env, repo, me);
    if (request.method === 'POST') return create(request, repo, me);
    return null;
  }

  const match = url.pathname.match(new RegExp(`^/api/challenges/(${ID})(/accept|/ws)?$`, 'i'));
  if (!match) return null;
  const [, id, action] = match;

  if (action === '/ws') return wait(request, env, id);
  if (action === '/accept' && request.method === 'POST') return accept(env, repo, id, me);
  if (!action && request.method === 'DELETE') return cancel(repo, id, me);
  return null;
}

async function list(env: Env, repo: D1ChallengeRepository, me: string): Promise<Response> {
  const open = (await repo.listOpen()).filter((c) => c.challengerId !== me);
  const ids = open.map((c) => c.challengerId);
  const [names, avgs] = await Promise.all([
    env.ACCESS.getUsernames(ids),
    env.INSIGHT.getAverages(ids).catch(() => ({} as Record<string, number>)),
  ]);
  return json(
    open.map((c) => ({
      displayName: names[c.challengerId] ?? "Unknown",
      avg: (avgs[c.challengerId] ?? 0).toFixed(2),
      playerId: c.challengerId,
      challengeId: c.challengeId,
      gameMode: c.config.gameMode
    }))
  );
}

// values of Config.vue - the server never trusts the client
const START_MODES = ['SI', 'DI', 'MI'];
const END_MODES = ['SO', 'DO', 'MO'];
const START_SCORES = [201, 301, 401, 501, 601, 701, 801, 901, 1001];
const isBestOf = (n: unknown): boolean =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 99 && (n as number) % 2 === 1;

// same format as buildConfig() in the GameController 
function toGameMode(b: any): string {
  if (
    !b ||
    !isBestOf(b.sets) ||
    !isBestOf(b.legs) ||
    !START_MODES.includes(b.startMode) ||
    !END_MODES.includes(b.endMode) ||
    !START_SCORES.includes(b.startScore)
  ) {
    throw new Error('Ungültige Spielkonfiguration.');
  }
  return `BO${b.sets} Sets-BO${b.legs} Legs-${b.startMode}${b.endMode}-${b.startScore}`;
}

async function create(request: Request, repo: D1ChallengeRepository, me: string): Promise<Response> {
  const body = await request.json().catch(() => null);

  const challenge = Challenge.create({
    challengeId: ChallengeId.generate(),
    challengerId: PlayerId.create(me),
    config: MatchConfig.create({ gameMode: toGameMode(body) })
  });
  await repo.add(challenge);

  return json({ challengeId: challenge.challengeId }, 201);
}

async function cancel(repo: D1ChallengeRepository, id: string, me: string): Promise<Response> {
  const challenge = await repo.findOpenById(ChallengeId.create(id));
  if (!challenge) return json({ message: 'Challenge nicht gefunden.' }, 404);
  if (challenge.challengerId !== me) return json({ message: 'Nur der Herausforderer kann abbrechen.' }, 403);

  challenge.cancel(PlayerId.create(me));
  await repo.close(challenge.challengeId);
  return new Response(null, { status: 204 });
}

async function accept(env: Env, repo: D1ChallengeRepository, id: string, me: string): Promise<Response> {
  const challenge = await repo.findOpenById(ChallengeId.create(id));
  if (!challenge) return json({ message: 'Challenge nicht mehr verfügbar.' }, 404);
  if (challenge.challengerId === me) {
    return json({ message: 'Die eigene Challenge kann nicht angenommen werden.' }, 403);
  }

  challenge.accept(PlayerId.create(me));
  const { matchId } = challenge.pullDomainEvents()[0] as unknown as { matchId: string };

  // concurrency guard, only the first accept gets here
  if (!(await repo.close(challenge.challengeId))) {
    return json({ message: 'Die Challenge wurde bereits angenommen.' }, 409);
  }

  const names = await env.ACCESS.getUsernames([challenge.challengerId, me]);
  const setup: MatchSetup = {
    matchId,
    gameMode: challenge.config.gameMode,
    participantA: {
      participantId: ParticipantId.generate(),
      playerId: challenge.challengerId,
      displayName: names[challenge.challengerId] ?? 'Spieler 1'
    },
    participantB: {
      participantId: ParticipantId.generate(),
      playerId: me,
      displayName: names[me] ?? 'Spieler 2'
    }
  };

  // creates the game (Durable Object + D1 row), then tells the waiting challenger
  await env.GAME_ROOM.get(env.GAME_ROOM.idFromName(matchId)).init(setup);
  await env.CHALLENGE_ROOM.get(env.CHALLENGE_ROOM.idFromName(id)).accepted(matchId);

  return json({ matchId });
}

// No owner check here, a matchId grants nothing, the game socket only lets the two logged in player in
function wait(request: Request, env: Env, id: string): Promise<Response> | Response {
  return rejectBadSocket(request, env) ?? env.CHALLENGE_ROOM.get(env.CHALLENGE_ROOM.idFromName(id)).fetch(request);
}

export function deleteStaleChallenges(env: Env): Promise<unknown> {
  return env.DB.prepare('DELETE FROM challenges WHERE created_at < ?1')
    .bind(Date.now() - CHALLENGE_TTL_MS)
    .run();
}

// Push channel for the waiting challenger (one instance per challengeId).
export class ChallengeRoom extends DurableObject<Env> {
  async fetch(): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);

    // accepted before the challenger's socket was open
    const matchId = await this.ctx.storage.get<string>('matchId');
    if (matchId) pair[1].send(JSON.stringify({ type: 'accepted', matchId }));

    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async accepted(matchId: string): Promise<void> {
    await this.ctx.storage.put('matchId', matchId);
    for (const ws of this.ctx.getWebSockets()) {
      ws.send(JSON.stringify({ type: 'accepted', matchId }));
    }
  }
}