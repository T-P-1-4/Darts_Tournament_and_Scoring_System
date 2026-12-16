// Tournament worker: REST api for tournaments, the state is one JSON snapshot per tournament in D1
//  The games are played in the game-worker.
//   index.ts   entry point: fetch (origin, session, routing) and queue (results of the games)
//   routes.ts  the routes of the api
//   view.ts    what the api answers
//   store.ts   bindings, errors, D1 and calls to the game-worker
import {
  MatchResult,
  ParticipantId,
  PlayerId,
  type Tournament,
  TournamentMatchStatus,
} from 'domain-lib';
import { routes } from './routes.js';
import { deletePlayerData, type Env, HttpError, type MatchMessage, mutate, type PlayerMessage } from './store.js';
import { allMatches } from './view.js';

// worker 

function originAllowed(env: Env, request: Request): boolean {
  if (request.method === 'GET') return true;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return !!origin && env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
}

function fail(error: unknown): Response {
  if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
  const message = error instanceof Error ? error.message : 'Unknown error';
  if (message.startsWith('D1_') || !(error instanceof Error)) {
    console.error(error);
    return Response.json({ error: 'Internal error' }, { status: 500 });
  }

  const status = message.startsWith('Only the host') ? 403 : /not found/i.test(message) ? 404 : /already|in use|full/i.test(message) ? 409 : 400;
  return Response.json({ error: message }, { status });
}

// results of the match management, the game started / finished 
function applyMatchMessage(t: Tournament, m: MatchMessage): void {
  const match = allMatches(t).find((x) => x.matchId === m.matchId);
  if (!match) return;
  if (m.type === 'MatchStarted') {
    if (match.status === TournamentMatchStatus.NEXT) t.markMatchRunning(match.matchId);
  } else if (match.status !== TournamentMatchStatus.CLOSED) {
    t.setMatchResult(match.matchId, MatchResult.create({ winner: ParticipantId.create(m.winnerId), result: m.result }));
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      if (!originAllowed(env, request)) throw new HttpError(403, 'Origin not allowed');
      const path = new URL(request.url).pathname;
      for (const [method, pattern, handler] of routes) {
        const found = method === request.method ? pattern.exec(path) : null;
        if (!found) continue;

        const cookie = request.headers.get('cookie');
        const session = cookie ? await env.ACCESS.getSession(cookie) : null;
        return await handler({
          env,
          request,
          params: found.slice(1).map(decodeURIComponent),
          viewer: session ? PlayerId.create(session.playerId) : null,
        });
      }
      throw new HttpError(404, 'Not found');
    } catch (error) {
      return fail(error);
    }
  },

  async queue(batch: MessageBatch<MatchMessage | PlayerMessage>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        console.log('[QUEUE] Received:', message.body);

        const body = message.body;
        if (body.type === 'PlayerDeleted') {
          await deletePlayerData(env, body.playerId);   // queue player-events, sent by the access-worker
        } else {
          await mutate(env, body.tournamentId, (t) => applyMatchMessage(t, body));
        }

        console.log('[QUEUE] Successfully processed:', message.body);
        message.ack();

      } catch (error) {
        console.error('[QUEUE] Processing failed:', {
          message: message.body,
          error: error instanceof Error
            ? {
              name: error.name,
              message: error.message,
              stack: error.stack
            }
            : String(error)
        });

        if (
          error instanceof HttpError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 409
        ) {
          // Permanent client/domain error: do not retry 
          console.error('[QUEUE] Permanent error, dropping message:', message.body);
          message.ack();
        } else {
          // Conflict or temporary server/infrastructure error
          console.warn('[QUEUE] Retrying message:', message.body);
          message.retry();
        }
      }
    }
  },

} satisfies ExportedHandler<Env, MatchMessage | PlayerMessage>;