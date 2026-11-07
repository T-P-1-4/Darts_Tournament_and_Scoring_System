import { proxyToGame, type Env } from "../_shared/game-proxy";

export const onRequest = (context: { request: Request; env: Env }): Promise<Response> =>
  proxyToGame(context.request, context.env);