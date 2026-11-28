interface Env {
  TOURNAMENT: {
    fetch(request: Request): Promise<Response>;
  };
}

// Only these routes reach the tournament-worker.
const ALLOWED = [
  { pattern: /^\/tournaments$/, methods: ["POST"] },
  { pattern: /^\/tournaments\/[^/]+$/, methods: ["GET", "PUT"] },
  { pattern: /^\/tournaments\/[^/]+\/settings$/, methods: ["PUT"] },
  { pattern: /^\/tournaments\/[^/]+\/(start|knockout|end|cancel|resync)$/, methods: ["POST"] },
  { pattern: /^\/tournaments\/[^/]+\/participants$/, methods: ["POST"] },
  { pattern: /^\/tournaments\/[^/]+\/participants\/[^/]+$/, methods: ["DELETE"] },
  { pattern: /^\/tournaments\/[^/]+\/matches\/[^/]+\/result$/, methods: ["PUT"] },
  { pattern: /^\/tournaments\/[^/]+\/boards$/, methods: ["POST"] },
  { pattern: /^\/tournaments\/[^/]+\/boards\/[^/]+$/, methods: ["GET", "PUT", "DELETE"] },
  { pattern: /^\/tournaments\/[^/]+\/boards\/[^/]+\/accept$/, methods: ["POST"] },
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

  const path = `/tournaments${suffix ? `/${suffix}` : ""}`;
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
  return env.TOURNAMENT.fetch(
    new Request(`https://tournament-worker${path}${search}`, request)
  );
};