import { handleRequest } from "./routes.js";
import { jsonError } from "./view.js";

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