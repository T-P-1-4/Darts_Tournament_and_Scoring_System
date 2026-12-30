import { describe, test, after } from "node:test";
import assert from "node:assert/strict";

// End-to-end test against the DEPLOYED access-worker (or the Pages proxy)
// Creates a throw-away account with a unique name and deletes it again

const BASE_URL = (
  process.env.BASE_URL ?? "https://thesis-submission.darts-tournament-and-scoring-system.pages.dev/api/identity"
).replace(/\/$/, "");

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const USERNAME = `t_${suffix}`; // max 20 characters
const PASSWORD = "Sicher#1234";

type ApiData = { [key: string]: any } | null;

interface ApiResponse {
  status: number;
  data: ApiData;
  setCookie: string | null;
}

interface CallOptions {
  body?: unknown;
  headers?: Record<string, string>;
  token?: string | null;
}

// Minimal HTTP client with one cookie
class Client {
  session: string | null = null;

  async call(
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<ApiResponse> {
    const token = options.token === undefined ? this.session : options.token;

    const requestHeaders: Record<string, string> = { ...options.headers };
    if (options.body !== undefined) requestHeaders["Content-Type"] = "application/json";
    if (token) requestHeaders.Cookie = `session=${token}`;

    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const text = await response.text();
    let data: ApiData = null;
    try {
      data = text ? (JSON.parse(text) as ApiData) : null;
    } catch {
      // not JSON
    }

    const setCookie =
      response.headers.getSetCookie().find((c) => c.startsWith("session=")) ?? null;
    if (setCookie) {
      const value = setCookie.slice("session=".length).split(";")[0];
      this.session = value || null;
    }

    return { status: response.status, data, setCookie };
  }
}

const client = new Client();
let playerId: string | null = null;
let oldToken: string | null = null;

describe("Access Worker E2E", () => {

  describe("Registration", () => {
    test("should register a new account", async () => {
      const res = await client.call("POST", "/register", {
        body: { username: USERNAME, password: PASSWORD },
      });

      assert.equal(res.status, 201);
      assert.match(String(res.data?.playerId), UUID);
      playerId = res.data?.playerId;
    });

    test("should reject a duplicate username, also with different casing", async () => {
      const same = await client.call("POST", "/register", {
        body: { username: USERNAME, password: PASSWORD },
      });
      const upper = await client.call("POST", "/register", {
        body: { username: USERNAME.toUpperCase(), password: PASSWORD },
      });

      assert.equal(same.status, 409);
      assert.equal(upper.status, 409);
    });

    test("should reject invalid input", async () => {
      const badName = await client.call("POST", "/register", {
        body: { username: "a!", password: PASSWORD },
      });
      const shortPassword = await client.call("POST", "/register", {
        body: { username: `x_${suffix}`, password: "short" },
      });
      const missing = await client.call("POST", "/register", { body: {} });

      assert.equal(badName.status, 400);
      assert.equal(shortPassword.status, 400);
      assert.equal(missing.status, 400);
    });
  });

  describe("Login and session", () => {
    test("should reject wrong credentials with the same message", async () => {
      const wrongPassword = await client.call("POST", "/login", {
        body: { username: USERNAME, password: "Falsch#1234" },
      });
      const unknownUser = await client.call("POST", "/login", {
        body: { username: `nobody_${suffix}`, password: PASSWORD },
      });

      assert.equal(wrongPassword.status, 401);
      assert.equal(unknownUser.status, 401);
      assert.equal(wrongPassword.data?.error, unknownUser.data?.error);
    });

    test("should report not logged in without a session", async () => {
      const me = await client.call("GET", "/me");
      const access = await client.call("GET", "/access");

      assert.equal(me.status, 200);
      assert.equal(me.data?.loggedIn, false);
      assert.equal(access.data?.allowed, false);
    });

    test("should log in and set a secure HttpOnly cookie", async () => {
      const res = await client.call("POST", "/login", {
        body: { username: USERNAME, password: PASSWORD },
      });

      assert.equal(res.status, 200);
      assert.equal(res.data?.playerId, playerId);
      assert.deepEqual(res.data?.roles, ["PLAYER"]);
      assert.ok(res.setCookie?.includes("HttpOnly"));
      assert.ok(res.setCookie?.includes("Secure"));
      assert.ok(client.session);
    });

    test("should return the session and answer role checks", async () => {
      const me = await client.call("GET", "/me");
      const loggedIn = await client.call("GET", "/access");
      const player = await client.call("GET", "/access?role=PLAYER");
      const host = await client.call("GET", "/access?role=TOURNAMENT_HOST");
      const unknownRole = await client.call("GET", "/access?role=ADMIN");

      assert.equal(me.data?.loggedIn, true);
      assert.equal(me.data?.playerId, playerId);
      assert.equal(loggedIn.data?.allowed, true);
      assert.equal(player.data?.allowed, true);
      assert.equal(host.data?.allowed, false);
      assert.equal(unknownRole.status, 400);
    });

    test("should accept the token as Bearer header and reject a tampered token", async () => {
      const token = client.session as string;

      const bearer = await client.call("GET", "/me", {
        token: null,
        headers: { Authorization: `Bearer ${token}` },
      });
      const tampered = await client.call("GET", "/me", {
        token: `${token.slice(0, -2)}xx`,
      });

      assert.equal(bearer.data?.loggedIn, true);
      assert.equal(tampered.data?.loggedIn, false);
    });
  });

  describe("Logout", () => {
    test("should clear the cookie and end the session", async () => {
      const res = await client.call("POST", "/logout");
      const me = await client.call("GET", "/me");

      assert.equal(res.status, 204);
      assert.ok(res.setCookie?.includes("Max-Age=0"));
      assert.equal(client.session, null);
      assert.equal(me.data?.loggedIn, false);
    });
  });

  describe("Account deletion", () => {
    test("should refuse deletion without a session", async () => {
      const res = await client.call("DELETE", "/me");

      assert.equal(res.status, 401);
    });

    test("should delete the own account and refuse login afterwards", async () => {
      await client.call("POST", "/login", {
        body: { username: USERNAME, password: PASSWORD },
      });
      oldToken = client.session;

      const deleted = await client.call("DELETE", "/me");
      assert.equal(deleted.status, 204);
      assert.equal(client.session, null);

      const login = await client.call("POST", "/login", {
        body: { username: USERNAME, password: PASSWORD },
      });
      assert.equal(login.status, 401);
    });

    test(
      "should reject the old token of a deleted account", async () => {
        const me = await client.call("GET", "/me", { token: oldToken });

        assert.equal(me.data?.loggedIn, false);
      }
    );

    test("should free the username after deletion", async () => {
      const res = await client.call("POST", "/register", {
        body: { username: USERNAME, password: PASSWORD },
      });

      assert.equal(res.status, 201);
      assert.notEqual(res.data?.playerId, playerId);
    });
  });

  describe("Routing and origin protection", () => {
    test("should answer 404 for unknown paths and wrong methods", async () => {
      const unknown = await client.call("GET", "/not-existing");
      const wrongMethod = await client.call("GET", "/register");

      assert.equal(unknown.status, 404);
      assert.equal(wrongMethod.status, 405); // path is known but only post not get 
    });

    test("should reject state-changing requests from foreign origins", async () => {
      const res = await client.call("POST", "/login", {
        body: { username: USERNAME, password: PASSWORD },
        headers: { Origin: "https://evil.example" },
      });

      assert.equal(res.status, 403);
    });
  });

  // Cleanup: removes the account created by the last registration test
  after(async () => {
    try {
      const cleanup = new Client();
      const login = await cleanup.call("POST", "/login", {
        body: { username: USERNAME, password: PASSWORD },
      });
      if (login.status === 200) await cleanup.call("DELETE", "/me");
    } catch {
      // best effort
    }
  });

});