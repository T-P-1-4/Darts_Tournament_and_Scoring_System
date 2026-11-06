import type { GameRoom } from './game';
import type { ChallengeRoom } from './challenge';

// Implemented by the access-worker (WorkerEntrypoint) 
export interface AccessRpc {
  getSession(cookie: string | null): Promise<{ playerId: string } | null>;
  getDisplayNames(playerIds: string[]): Promise<Record<string, string>>;
}

export interface Env {
  DB: D1Database;
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  CHALLENGE_ROOM: DurableObjectNamespace<ChallengeRoom>;
  ACCESS: AccessRpc;
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// WebSocket handshakes carry the session cookie
export function rejectBadSocket(request: Request): Response | null {
  if (request.headers.get('Upgrade') !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return new Response('Forbidden origin', { status: 403 });
  }
  return null;
}