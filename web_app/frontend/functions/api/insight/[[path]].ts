interface Env {
  INSIGHT: {
    fetch(request: Request): Promise<Response>;
  };
}

// Only these routes reach the insight-worker. All of them are read only.
const ALLOWED = [
  // one match: all stats (tournament matches public, other matches only for the players)
  { pattern: /^\/insight\/matches\/[^/]+$/, methods: ["GET"] },
  // tournament: cumulated stats, highlights, overall average, all matches
  { pattern: /^\/insight\/tournaments\/[^/]+\/(stats|highlights|average|matches)$/, methods: ["GET"] },
  // tournament: all matches of one participant
  { pattern: /^\/insight\/tournaments\/[^/]+\/participants\/[^/]+\/matches$/, methods: ["GET"] },
  // own data, login required: stats, matches, hosted tournaments, win rates, data export
  { pattern: /^\/insight\/me\/(stats|matches|tournaments|match-win-rate|leg-win-rate|export)$/, methods: ["GET"] },
];

function jsonError(status: number, error: string, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
}): Promise<Response> => {
  const { request, env, params } = context;

  const suffix = Array.isArray(params.path)
    ? params.path.join("/")
    : params.path ?? "";

  const path = `/insight${suffix ? `/${suffix}` : ""}`;
  const route = ALLOWED.find((r) => r.pattern.test(path));

  if (!route) {
    return jsonError(404, "Not found.");
  }

  if (!route.methods.includes(request.method)) {
    return jsonError(405, "Method not allowed.", {
      Allow: route.methods.join(", "),
    });
  }

  const search = new URL(request.url).search;

  // Cookie and origin are forwarded, the worker checks session and origin.
  return env.INSIGHT.fetch(
    new Request(`https://insight-worker${path}${search}`, request)
  );
};