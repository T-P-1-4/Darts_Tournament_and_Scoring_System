export interface Env {
  GAME: { fetch(request: Request): Promise<Response> };
}

const UUID = "[0-9a-f-]{36}";

// Only these routes reach the game-worker (path after /api/).
const ROUTES: { pattern: RegExp; methods: string[] }[] = [
  { pattern: /^challenges$/, methods: ["GET", "POST"] },
  { pattern: new RegExp(`^challenges/${UUID}$`, "i"), methods: ["DELETE"] },
  { pattern: new RegExp(`^challenges/${UUID}/accept$`, "i"), methods: ["POST"] },
  { pattern: new RegExp(`^challenges/${UUID}/ws$`, "i"), methods: ["GET"] },   // ws
  { pattern: new RegExp(`^games/${UUID}/ws$`, "i"), methods: ["GET"] },        // ws
];

function jsonError(status: number, error: string, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export async function proxyToGame(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\//, "");

  const route = ROUTES.find((r) => r.pattern.test(path));
  if (!route) {
    return jsonError(404, "Not found.");
  }
  if (!route.methods.includes(request.method)) {
    return jsonError(405, "Method not allowed.", { Allow: route.methods.join(", ") });
  }

  // game-worker expects the /api prefix 
  return env.GAME.fetch(new Request(`https://game-worker/api/${path}${url.search}`, request));
}