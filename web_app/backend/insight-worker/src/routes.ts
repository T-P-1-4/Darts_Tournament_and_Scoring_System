import {
  calculatePlayerStatistics,
  calculatePlayerTournamentStatistics,
  calculateTournamentStatistics,
  type GameData,
} from "domain-lib";
import type { Env } from "./index.js";
import * as store from "./store.js";
import {
  averageView,
  exportView,
  highlightsView,
  jsonError,
  json,
  legWinRateView,
  matchDetailView,
  matchListView,
  matchWinRateView,
  notFound,
} from "./view.js";

interface Ctx {
  env: Env;
  request: Request;
  url: URL;
  params: string[]; // Capture-Groups of Patterns 
}

// Helper

async function sessionPlayerId(ctx: Ctx): Promise<string | null> {
  const session = await ctx.env.ACCESS.getSession(ctx.request.headers.get("Cookie"));
  return session?.playerId ?? null;
}

async function tournamentStats(env: Env, tournamentId: string) {
  const tournament = await store.loadTournament(env, tournamentId);
  if (!tournament) return null;
  return calculateTournamentStatistics(tournament, await store.loadTournamentGames(env, tournamentId));
}

// Stast of the loggedin player optionally only for one tournament
async function playerReport(ctx: Ctx, playerId: string) {
  const games = await store.loadPlayerGames(ctx.env, playerId);
  const tournamentId = ctx.url.searchParams.get("tournamentId");
  return tournamentId
    ? calculatePlayerTournamentStatistics(playerId, tournamentId, games)
    : calculatePlayerStatistics(playerId, games);
}


const publicRoutes: Array<{ pattern: RegExp; handle: (ctx: Ctx) => Promise<Response> }> = [
  {
    // All stats of a game
    pattern: /^\/insight\/matches\/([^/]+)$/,
    handle: async (ctx) => {
      const game = await store.loadGame(ctx.env, ctx.params[0]);
      if (!game) return notFound();
      if (game.tournamentId === null) {
        const playerId = await sessionPlayerId(ctx);
        if (playerId === null) return jsonError(401, "Login required.");
        if (!game.participants.some((p) => p.playerId === playerId)) return notFound();
      }
      return json(matchDetailView(game));
    },
  },
  {
    // cummulated stats of all participants
    pattern: /^\/insight\/tournaments\/([^/]+)\/stats$/,
    handle: async ({ env, params }) => {
      const stats = await tournamentStats(env, params[0]);
      return stats ? json(stats) : notFound();
    },
  },
  {
    // Highlights: Short Games, 170+, Checkouts 100+
    pattern: /^\/insight\/tournaments\/([^/]+)\/highlights$/,
    handle: async ({ env, params }) => {
      const stats = await tournamentStats(env, params[0]);
      return stats ? json(highlightsView(stats)) : notFound();
    },
  },
  {
    // tournament avg
    pattern: /^\/insight\/tournaments\/([^/]+)\/average$/,
    handle: async ({ env, params }) => {
      const stats = await tournamentStats(env, params[0]);
      return stats ? json(averageView(stats)) : notFound();
    },
  },
  {
    // all games of a tournament with result and avg
    pattern: /^\/insight\/tournaments\/([^/]+)\/matches$/,
    handle: async ({ env, params }) => {
      if (!(await store.loadTournament(env, params[0]))) return notFound();
      return json(matchListView(await store.loadTournamentGames(env, params[0])));
    },
  },
  {
    // all games of a participant within a tournament
    pattern: /^\/insight\/tournaments\/([^/]+)\/participants\/([^/]+)\/matches$/,
    handle: async ({ env, params }) => {
      const [tournamentId, participantId] = params;
      if (!(await store.loadTournament(env, tournamentId))) return notFound();
      const games: GameData[] = await store.loadTournamentGames(env, tournamentId);
      return json(
        matchListView(games.filter((g) => g.participants.some((p) => p.participantId === participantId))),
      );
    },
  },
];

const privateRoutes: Array<{
  pattern: RegExp;
  handle: (ctx: Ctx, playerId: string) => Promise<Response>;
}> = [
  {
    // all stats of a loggedin player
    pattern: /^\/insight\/me\/stats$/,
    handle: async (ctx, playerId) => json(await playerReport(ctx, playerId)),
  },
  {
    // all games of a loggedin Player with result and avg
    pattern: /^\/insight\/me\/matches$/,
    handle: async (ctx, playerId) => json(matchListView(await store.loadPlayerGames(ctx.env, playerId))),
  },
  {
    // Tournaments created by the player as host
    pattern: /^\/insight\/me\/tournaments$/,
    handle: async (ctx, playerId) => json(await store.loadHostedTournamentInfos(ctx.env, playerId)),
  },
  {
    pattern: /^\/insight\/me\/match-win-rate$/,
    handle: async (ctx, playerId) => json(matchWinRateView(await playerReport(ctx, playerId))),
  },
  {
    pattern: /^\/insight\/me\/leg-win-rate$/,
    handle: async (ctx, playerId) => json(legWinRateView(await playerReport(ctx, playerId))),
  },
  {
    // DataExport
    pattern: /^\/insight\/me\/export$/,
    handle: async (ctx, playerId) => {
      const [games, tournaments] = await Promise.all([
        store.loadPlayerGames(ctx.env, playerId),
        store.loadHostedTournaments(ctx.env, playerId),
      ]);
      const response = json(exportView(playerId, games, tournaments));
      response.headers.set("Content-Disposition", 'attachment; filename="darts-export.json"');
      return response;
    },
  },
];

// entry

const decodeParams = (match: RegExpExecArray) => match.slice(1).map(decodeURIComponent);

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return jsonError(405, "Method not allowed.", { Allow: "GET" });
  }

  const url = new URL(request.url);
  const base = { env, request, url };

  for (const route of publicRoutes) {
    const match = route.pattern.exec(url.pathname);
    if (match) return route.handle({ ...base, params: decodeParams(match) });
  }

  for (const route of privateRoutes) {
    const match = route.pattern.exec(url.pathname);
    if (!match) continue;

    const ctx = { ...base, params: decodeParams(match) };
    const playerId = await sessionPlayerId(ctx);
    if (playerId === null) {
      return jsonError(401, "Login required.", { "Cache-Control": "no-store" });
    }
    const response = await route.handle(ctx, playerId);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  return notFound();
}