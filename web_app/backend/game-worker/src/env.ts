import type { GameRoom } from './game';
import type { ChallengeRoom } from './challenge';

// Implemented by the access-worker (WorkerEntrypoint) 
export interface AccessRpc {
  getSession(cookie: string | null): Promise<{ playerId: string } | null>;
  getUsernames(playerIds: string[]): Promise<Record<string, string>>;
}

// Implemented by the insight-worker (WorkerEntrypoint)
export interface InsightRpc {
  getAverages(playerIds: string[]): Promise<Record<string, number>>;
}

// Messages for the tournament-worker (queue match-events): the game of a tournament match started / finished
export type MatchMessage =
  | { type: 'MatchStarted'; tournamentId: string; matchId: string }
  | { type: 'MatchFinished'; tournamentId: string; matchId: string; winnerId: string; result: string };

export interface Env {
  DB: D1Database;
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  CHALLENGE_ROOM: DurableObjectNamespace<ChallengeRoom>;
  ACCESS: AccessRpc;
  INSIGHT: InsightRpc;
  MATCH_EVENTS: Queue<MatchMessage>;   // see [[queues.producers]] in wrangler.toml
  ALLOWED_ORIGINS: string;   // comma separated, see [vars] in wrangler.toml
}

// Replaces a deleted account in games, there is no such player in the access-worker
export const DELETED_PLAYER_ID = '00000000-0000-0000-0000-000000000000';
export const DELETED_PLAYER_NAME = 'Deleted-Player';

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Requests of browsers carry an Origin header: it has to be one of our own pages
export function originAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;   // no browser cross-site request
  return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
}

// WebSocket handshakes carry the session cookie: only accept real upgrades from our own pages
export function rejectBadSocket(request: Request, env: Env): Response | null {
  if (request.headers.get('Upgrade') !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }
  if (!originAllowed(request, env)) return new Response('Forbidden origin', { status: 403 });
  return null;
}