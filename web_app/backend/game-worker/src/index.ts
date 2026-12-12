import { ChallengeRoom, deleteStaleChallenges, handleChallenges } from './challenge';
import { json, originAllowed, type Env } from './env';
import { connectToGame, GameRoom, GameRpc } from './game';

// Durable Object classes have to be exported from the entry module
export { GameRoom, ChallengeRoom, GameRpc };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // cookie login: state-changing requests have to come from our own pages
    if (request.method !== 'GET' && !originAllowed(request, env)) {
      return json({ message: 'Origin not legal.' }, 403);
    }

    try {
      // declaration must happen before session is checked, boards of tournaments do not have a session
      // challenge games and tournament games share this one route
      const game = url.pathname.match(/^\/api\/games\/([0-9a-f-]{36})\/ws$/i);

      if (game) {
        const boardId = url.searchParams.get('boardId');
        const boardNumber = url.searchParams.get('boardNumber');
        const referee = url.searchParams.get('referee');

        // Tournament board connects for both players
        if (boardId ) {
          return await connectToGame(request, env, game[1], null, boardId, boardNumber, referee);
        }
      }

      // every route needs a login, the playerId always comes from the session, never from the client
      const session = await env.ACCESS.getSession(request.headers.get('cookie'));
      if (!session) return json({ message: 'Not LoggedIn.' }, 401);

      if (game) {
        return await connectToGame(request, env, game[1], session.playerId);
      }

      return (
        (await handleChallenges(request, env, url, session.playerId)) ??
        json({ message: 'Not found' }, 404)
      );
    } catch (e) {
      console.error('request failed', e);   // also covers a failing ACCESS RPC call
      return json({ message: e instanceof Error ? e.message : 'ERROR.' }, 400);
    }
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await deleteStaleChallenges(env);
  }
};