interface Env {
  ACCESS: { fetch(request: Request): Promise<Response> };
}

// Only these routes reach the access-worker.
const ALLOWED = new Map<string, string[]>([
  ["register", ["POST"]],
  ["login", ["POST"]],
  ["logout", ["POST"]],
  ["me", ["GET", "DELETE"]],
  ["access", ["GET"]],
]);

function jsonError(status: number, error: string, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
}): Promise<Response> => {
  const { request, env, params } = context;

  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path ?? "");
  const methods = ALLOWED.get(path);

  if (!methods) {
    return jsonError(404, "Not found.");
  }
  if (!methods.includes(request.method)) {
    return jsonError(405, "Method not allowed.", { Allow: methods.join(", ") });
  }

  const search = new URL(request.url).search;
  // Host name is irrelevant for a service binding, only the path matters.
  return env.ACCESS.fetch(new Request(`https://access-worker/${path}${search}`, request));
};