import { handleRequest } from "./routes.js";
import { jsonError } from "./view.js";
import { WorkerEntrypoint } from "cloudflare:workers";
import { calculatePlayerStatistics } from "domain-lib";
import { loadGamesOfPlayers } from "./store.js";

export interface Env {
  // Access worker (service binding): only getSession is used
  ACCESS: { getSession(cookie: string | null): Promise<{ playerId: string } | null> };
  // Databases of game- and tournament-worker (read only, see store.ts)
  GAME_DB: D1Database;
  TOURNAMENT_DB: D1Database;
  // Comma separated list
  ALLOWED_ORIGINS: string;
}

function originAllowed(origin: string, allowed: string): boolean {
  return allowed
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .some((entry) => {
      const pattern = entry.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[a-z0-9-]+");
      return new RegExp(`^${pattern}$`).test(origin);
    });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    if (origin && !originAllowed(origin, env.ALLOWED_ORIGINS)) {
      return jsonError(403, "Origin not allowed.");
    }

    try {
      return await handleRequest(request, env);
    } catch (error) {
      console.error(error);
      return jsonError(500, "Internal error.");
    }
  },
};

// Rpc class for worker bindings
const MAX_PLAYERS = 50; 
const CACHE_MS = 2 * 60 * 1000; 

// one cache per playerId -> average
const cache = new Map<string, { average: number; at: number }>();

export class InsightRpc extends WorkerEntrypoint<Env> {
  // { [playerId]: average } over all finished games 
  async getAverages(playerIds: string[]): Promise<Record<string, number>> {
    const ids = [...new Set(playerIds)].slice(0, MAX_PLAYERS);
    const now = Date.now();
    const averages: Record<string, number> = {};

    const missing: string[] = [];
    for (const id of ids) {
      const hit = cache.get(id);
      if (hit && now - hit.at < CACHE_MS) averages[id] = hit.average;
      else missing.push(id);
    }
    if (missing.length === 0) return averages;

    const games = await loadGamesOfPlayers(this.env, missing);
    for (const id of missing) {
      const own = games.filter((game) => game.participants.some((p) => p.playerId === id));
      const average = calculatePlayerStatistics(id, own).summary.average;
      cache.set(id, { average, at: now });
      averages[id] = average;
    }
    return averages;
  }
}