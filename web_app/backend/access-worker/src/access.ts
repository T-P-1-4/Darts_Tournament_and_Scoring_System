
/**
 * Cloudflare Worker – Bounded Context: Identity & Access
 *
 * Uses the domain_lib and provides the  D1 repository, PBKDF2 password hasher, 
 * HMAC session tokens and a Cloudflare Queue event publisher.
 *
 * Endpoints:
 *   POST   /register   { username, password }  -> 201 { playerId }
 *   POST   /login      { username, password }  -> 200 { playerId, roles } + session cookie
 *   POST   /logout                              -> 204, clears the cookie
 *   GET    /me                                  -> 200 { loggedIn, playerId?, roles? }
 *   GET    /access?role=TOURNAMENT_HOST         -> 200 { allowed }  (without role: logged in?)
 *   DELETE /me                                  -> 204, deletes the own account
 *
 * Other workers can read the token from the cookie (or "Authorization: Bearer")
 * and verify it with the same SESSION_SECRET, or call GET /access.
 */

import {
  Player,
  PlayerId,
  Username,
  Password,
  parseRole,
  PlayerRegistrationService,
  IdentityService,
  PlayerDeletionService,
  UsernameAlreadyTakenError,
  InvalidCredentialsError,
  NotAllowedError,
  PlayerNotFoundError,
} from "domain-lib";

import { WorkerEntrypoint } from "cloudflare:workers";


const COOKIE_NAME = "session";
const DEFAULT_TTL_SECONDS = 3600; //1h

//************************************************************************ */
// encoding helpers
//************************************************************************ */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

//************************************************************************ */
// PasswordHasher (PBKDF2) 
//************************************************************************ */

class Pbkdf2PasswordHasher {
  // 100_000 is the maximum Cloudflare Workers allows for PBKDF2.
  constructor(iterations = 100_000) {
    this.iterations = iterations;
  }

  async hash(plain) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const derived = await this.#derive(plain, salt, this.iterations);
    return `pbkdf2-sha256$${this.iterations}$${toBase64Url(salt)}$${toBase64Url(derived)}`;
  }

  async verify(plain, stored) {
    try {
      const [algorithm, iterations, salt, expected] = stored.split("$");
      if (algorithm !== "pbkdf2-sha256" || !iterations || !salt || !expected) {
        return false;
      }
      const derived = await this.#derive(plain, fromBase64Url(salt), Number(iterations));
      return timingSafeEqual(derived, fromBase64Url(expected));
    } catch {
      return false;
    }
  }

  async #derive(plain, salt, iterations) {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(plain),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      key,
      256
    );
    return new Uint8Array(bits);
  }
}

//************************************************************************ */
// SessionTokenService (HMAC-SHA256)
//************************************************************************ */

class HmacSessionTokenService {
  constructor(secret, ttlSeconds = DEFAULT_TTL_SECONDS) {
    if (typeof secret !== "string" || secret.length < 32) {
      throw new Error("SESSION_SECRET has to be at least 32 characters long.");
    }
    this.ttlSeconds = ttlSeconds;
    this.key = crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"]
    );
  }

  async issue({ playerId, roles }) {
    const iat = Math.floor(Date.now() / 1000);
    const payload = {
      sub: playerId,
      roles: [...roles],
      iat,
      exp: iat + this.ttlSeconds,
    };
    const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
    const signature = await crypto.subtle.sign("HMAC", await this.key, encoder.encode(body));
    return `${body}.${toBase64Url(new Uint8Array(signature))}`;
  }

  async verify(token) {
    try {
      const parts = token.split(".");
      if (parts.length !== 2) return null;
      const [body, signature] = parts;

      const valid = await crypto.subtle.verify(
        "HMAC",
        await this.key,
        fromBase64Url(signature),
        encoder.encode(body)
      );
      if (!valid) return null;

      const payload = JSON.parse(decoder.decode(fromBase64Url(body)));
      if (payload.exp * 1000 <= Date.now()) return null;

      return {
        playerId: PlayerId.create(payload.sub),
        roles: payload.roles.map(parseRole),
        expiresAt: new Date(payload.exp * 1000),
      };
    } catch (err) {
      console.error("token verify failed:", err);
      return null;
    }
  }
}

//************************************************************************ */
// PlayerRepository (D1)
//************************************************************************ */

function toPlayer(row) {
  return Player.reconstitute({
    playerId: row.player_id as PlayerId,
    username: Username.create(row.username),
    password: Password.fromHash(row.password_hash),
    roles: JSON.parse(row.roles).map(parseRole),
  });
}

class D1PlayerRepository {
  constructor(db) {
    this.db = db;
  }

  async findById(playerId) {
    const row = await this.db
      .prepare("SELECT * FROM players WHERE player_id = ?1")
      .bind(playerId)
      .first();
    return row ? toPlayer(row) : null;
  }

  async findByUsername(username) {
    const row = await this.db
      .prepare("SELECT * FROM players WHERE username_key = ?1")
      .bind(username.key)
      .first();
    return row ? toPlayer(row) : null;
  }

  async existsByUsername(username) {
    const row = await this.db
      .prepare("SELECT 1 AS found FROM players WHERE username_key = ?1")
      .bind(username.key)
      .first();
    return row !== null;
  }

  async save(player) {
    try {
      await this.db
        .prepare(
          `INSERT INTO players (player_id, username, username_key, password_hash, roles, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6)
           ON CONFLICT(player_id) DO UPDATE SET
             password_hash = excluded.password_hash,
             roles = excluded.roles`
        )
        .bind(
          player.playerId,
          player.getUsername().value,
          player.getUsername().key,
          player.getPassword().value,
          JSON.stringify([...player.getRoles()]),
          new Date().toISOString()
        )
        .run();
    } catch (err) {
      const message = String(err?.message ?? err);
      if (message.includes("UNIQUE") && message.includes("username_key")) {
        throw new UsernameAlreadyTakenError(player.getUsername().value);
      }
      throw err;
    }
  }

  async delete(playerId) {
    await this.db
      .prepare("DELETE FROM players WHERE player_id = ?1")
      .bind(playerId)
      .run();
  }
}

//************************************************************************ */
// DomainEventPublisher (Cloudflare Queue)
//************************************************************************ */

class QueueEventPublisher {
  constructor(queue) {
    this.queue = queue;
  }

  async publish(events) {
    if (events.length === 0) return;
    if (!this.queue) {
      console.warn("PLAYER_EVENTS queue is not bound, events are not published.");
      return;
    }
    await this.queue.sendBatch(
      events.map((event) => ({
        body: {
          type: event.type,
          playerId: event.playerId,
          occurredAt: event.occurredAt.toISOString(),
        },
      }))
    );
  }
}

//************************************************************************ */
// composition root 
//************************************************************************ */

const containers = new WeakMap();

function ttlSeconds(env) {
  const value = Number(env.SESSION_TTL_SECONDS);
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_TTL_SECONDS;
}

function getServices(env) {
  let services = containers.get(env);
  if (!services) {
    const players = new D1PlayerRepository(env.DB);
    const hasher = new Pbkdf2PasswordHasher();
    const tokens = new HmacSessionTokenService(env.SESSION_SECRET, ttlSeconds(env));
    const publisher = new QueueEventPublisher(env.PLAYER_EVENTS);

    services = {
      registration: new PlayerRegistrationService(players, hasher),
      identity: new IdentityService(players, hasher, tokens),
      deletion: new PlayerDeletionService(players, publisher),
    };
    containers.set(env, services);
  }
  return services;
}

//************************************************************************ */
// HTTP helpers 
//************************************************************************ */

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  if (origin && allowedOrigins(env).includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    headers.set("Vary", "Origin");
  }
  return headers;
}

function json(body, status, cors, extraHeaders = {}) {
  const headers = new Headers(cors);
  headers.set("Cache-Control", "no-store");
  if (body !== null) headers.set("Content-Type", "application/json");
  for (const [key, value] of Object.entries(extraHeaders)) headers.append(key, value);
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

function readToken(request) {
  const auth = request.headers.get("Authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7);

  const cookie = request.headers.get("Cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE_NAME) return value.join("=");
  }
  return null;
}

function sessionCookie(value, env, maxAge) {
  const parts = [
    `${COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (env.COOKIE_DOMAIN) parts.push(`Domain=${env.COOKIE_DOMAIN}`);
  return parts.join("; ");
}

function errorResponse(err, cors) {
  if (err instanceof UsernameAlreadyTakenError) return json({ error: err.message }, 409, cors);
  if (err instanceof InvalidCredentialsError) return json({ error: err.message }, 401, cors);
  if (err instanceof NotAllowedError) return json({ error: err.message }, 403, cors);
  if (err instanceof PlayerNotFoundError) return json({ error: err.message }, 404, cors);
  console.error(err);
  return json(
    { error: "Internal server error"},
    500,
    cors
  );
}

//************************************************************************ */
// routes 
//************************************************************************ */

async function register(request, services, cors) {
  const body = await readJson(request);
  const { username, password } = body ?? {};
  if (typeof username !== "string" || typeof password !== "string") {
    return json({ error: "username and password are required." }, 400, cors);
  }

  // Validation errors of the domain are plain Errors, so check them up front.
  try {
    Username.create(username);
    Password.assertValidPlain(password);
  } catch (err) {
    return json({ error: err.message }, 400, cors);
  }

  const playerId = await services.registration.register({ username, password });
  return json({ playerId: playerId }, 201, cors);
}

async function login(request, env, services, cors) {
  const body = await readJson(request);
  const { username, password } = body ?? {};
  if (typeof username !== "string" || typeof password !== "string") {
    return json({ error: "username and password are required." }, 400, cors);
  }

  const token = await services.identity.login(username, password);
  const session = await services.identity.authenticate(token);

   if (!session) {
    throw new Error("Issued session token could not be verified.");
  }
  return json(
    { playerId: session.playerId, roles: session.roles },
    200,
    cors,
    { "Set-Cookie": sessionCookie(token, env, ttlSeconds(env)) }
  );
}

async function me(request, services, cors) {
  const session = await services.identity.authenticate(readToken(request));
  if (!session) return json({ loggedIn: false }, 200, cors);
  return json(
    { loggedIn: true, playerId: session.playerId, roles: session.roles },
    200,
    cors
  );
}

async function access(request, url, services, cors) {
  const token = readToken(request);
  const roleParam = url.searchParams.get("role");

  if (!roleParam) {
    const session = await services.identity.authenticate(token);
    return json({ allowed: session !== null }, 200, cors);
  }

  let role;
  try {
    role = parseRole(roleParam);
  } catch (err) {
    return json({ error: err.message }, 400, cors);
  }
  const allowed = await services.identity.hasAnyRole(token, [role]);
  return json({ allowed }, 200, cors);
}

async function deleteAccount(request, env, services, cors) {
  const session = await services.identity.authenticate(readToken(request));
  if (!session) return json({ error: "Not logged in." }, 401, cors);

  await services.deletion.delete(session.playerId, session.playerId);
  return json(null, 204, cors, { "Set-Cookie": sessionCookie("", env, 0) });
}

//************************************************************************ */
// worker
//************************************************************************ */

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    //state-changing requests from foreign origins are rejected.
    const origin = request.headers.get("Origin");
    if (request.method !== "GET" && origin && !allowedOrigins(env).includes(origin)) {
      return json({ error: "Origin not allowed." }, 403, cors);
    }

    const url = new URL(request.url);

    try {
      const services = getServices(env);

      switch (`${request.method} ${url.pathname}`) {
        case "POST /register":
          return await register(request, services, cors);
        case "POST /login":
          return await login(request, env, services, cors);
        case "POST /logout":
          return json(null, 204, cors, { "Set-Cookie": sessionCookie("", env, 0) });
        case "GET /me":
          return await me(request, services, cors);
        case "GET /access":
          return await access(request, url, services, cors);
        case "DELETE /me":
          return await deleteAccount(request, env, services, cors);
        default:
          return json({ error: "Not found." }, 404, cors);
      }
    } catch (err) {
      return errorResponse(err, cors);
    }
  },
};
 
function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}
 
// one token service per isolate
let tokenService;
const tokens = (env) => (tokenService ??= new HmacSessionTokenService(env.SESSION_SECRET));
 
export class AccessRpc extends WorkerEntrypoint {
  // Cookie header of the original request -> { playerId } of the logged-in player, otherwise null
  async getSession(cookie) {
    const token = readCookie(cookie, COOKIE_NAME);
    if (!token) return null;
 
    const session = await tokens(this.env).verify(token);
    return session ? { playerId: session.playerId } : null; 
  }
 
  // { [playerId]: displayName } for the lobby list and the match participants
  async getDisplayNames(playerIds) {
    const ids = [...new Set(playerIds)].slice(0, 50);
    if (ids.length === 0) return {};
 
    const marks = ids.map((_, i) => `?${i + 1}`).join(",");
    const { results } = await this.env.DB
      .prepare(`SELECT player_id, username FROM players WHERE player_id IN (${marks})`)
      .bind(...ids)
      .all();
 
    return Object.fromEntries(results.map((r) => [r.player_id, r.display_name]));
  }
}
