interface Env {
  ACCESS: { fetch(request: Request): Promise<Response> };
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
}): Promise<Response> => {
  const { request, env, params } = context;

  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path ?? "");
  const search = new URL(request.url).search;

  // Host name is irrelevant for a service binding, only the path is importent 
  const target = new URL(`https://access-worker/${path}${search}`);
  return env.ACCESS.fetch(new Request(target, request));
};