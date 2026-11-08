import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";

/**
 * End-to-end test against the DEPLOYED app (Pages proxy -> access-worker + game-worker).
 * Creates two throw-away accounts and a challenge, cancels it and deletes everything again.
 * Register / login / delete are only set-up and clean-up here, they are covered by the access test.
 *
 *   BASE_URL=https://<pages-domain>/api node --test test/challenges.e2e.test.ts
 */

const BASE_URL_ACCESS = (
  process.env.BASE_URL_ACCESS ?? "https://game.darts-tournament-and-scoring-system.pages.dev/api/identity"
).replace(/\/$/, "");

const BASE_URL_GAME = (
  process.env.BASE_URL_GAME ?? "https://game.darts-tournament-and-scoring-system.pages.dev/api"
).replace(/\/$/, "");

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const PASSWORD = "Sicher#1234";
const CONFIG = { sets: 1, legs: 3, startMode: "SI", endMode: "DO", startScore: 501 };

type ApiData = { [key: string]: any } | null;

interface ApiResponse {
  status: number;
  data: ApiData;
  headers: Headers;
}

interface CallOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

// Minimal HTTP client with one cookie
class Client {
  session: string | null = null;

  async call(origin: string, method: string, path: string, options: CallOptions = {}): Promise<ApiResponse> {
    const requestHeaders: Record<string, string> = { ...options.headers };
    if (options.body !== undefined) requestHeaders["Content-Type"] = "application/json";
    if (this.session) requestHeaders.Cookie = `session=${this.session}`;

    let res = null;
    if (origin === "1") {
      res = await fetch(`${BASE_URL_ACCESS}${path}`, {
        method,
        headers: requestHeaders,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    } else if (origin === "2") {
      res = await fetch(`${BASE_URL_GAME}${path}`, {
        method,
        headers: requestHeaders,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    }
    const response = res;

    const text = await response.text();
    let data: ApiData = null;
    try {
      data = text ? (JSON.parse(text) as ApiData) : null;
    } catch {
      data = { raw: text.slice(0, 300) }; // e.g. an HTML error page
    }

    const setCookie = response.headers.getSetCookie().find((c) => c.startsWith("session="));
    if (setCookie) {
      this.session = setCookie.slice("session=".length).split(";")[0] || null;
    }

    return { status: response.status, data, headers: response.headers };
  }
}

// shown when an assertion fails: the server's answer
const detail = (res: ApiResponse) => `${res.status} ${JSON.stringify(res.data)}`;

interface User {
  name: string;
  client: Client;
}

const alice: User = { name: `t_${suffix}a`, client: new Client() };
const bob: User = { name: `t_${suffix}b`, client: new Client() };
let challengeId: string | null = null;

async function signUp(user: User) {
  const credentials = { username: user.name, password: PASSWORD };
  const reg = await user.client.call("1", "POST", "/register", { body: credentials });
  assert.equal(reg.status, 201, `register: ${detail(reg)}`);
  const login = await user.client.call("1", "POST", "/login", { body: credentials });
  assert.equal(login.status, 200, `login: ${detail(login)}`);
}

const idsOf = (res: ApiResponse): string[] =>
  Array.isArray(res.data) ? res.data.map((c: any) => c.challengeId) : [];

describe("Game Worker E2E", () => {
  before(async () => {
    await signUp(alice);
    await signUp(bob);
  });

  describe("Challenge Tests", () => {
    test("should require a login", async () => {
      const res = await new Client().call("2", "POST", "/challenges", { body: CONFIG });

      assert.equal(res.status, 401, detail(res));
    });

    test("should answer 405 for wrong methods (proxy allowlist)", async () => {
      const res = await alice.client.call("2", "PUT", "/challenges", { body: CONFIG });

      assert.equal(res.status, 405, detail(res));
      assert.match(res.headers.get("Allow") ?? "", /POST/);
    });

    test("should reject state-changing requests from foreign origins", async () => {
      const res = await alice.client.call("2", "POST", "/challenges", {
        body: CONFIG,
        headers: { Origin: "https://evil.example" },
      });

      assert.equal(res.status, 403, detail(res));
    });

    test("should reject an invalid configuration", async () => {
      const evenSets = await alice.client.call("2", "POST", "/challenges", {
        body: { ...CONFIG, sets: 2 },
      });
      const badScore = await alice.client.call("2", "POST", "/challenges", {
        body: { ...CONFIG, startScore: 500 },
      });
      const empty = await alice.client.call("2", "POST", "/challenges", { body: {} });

      assert.equal(evenSets.status, 400, detail(evenSets));
      assert.equal(badScore.status, 400, detail(badScore));
      assert.equal(empty.status, 400, detail(empty));
    });

    test("should create a challenge", async () => {
      const res = await alice.client.call("2", "POST", "/challenges", { body: CONFIG });

      assert.equal(res.status, 201, detail(res));
      assert.match(String(res.data?.challengeId), UUID);
      challengeId = res.data?.challengeId;
    });

    test("should show it to other players but not to the challenger", async () => {
      const forBob = await bob.client.call("2", "GET", "/challenges");
      const forAlice = await alice.client.call("2", "GET", "/challenges");

      assert.equal(forBob.status, 200, detail(forBob));
      assert.ok(idsOf(forBob).includes(challengeId as string), "bob sees the challenge");
      assert.ok(!idsOf(forAlice).includes(challengeId as string), "alice does not see her own");

      // names come from the access-worker (AccessRpc.getDisplayNames)
      const entry = (forBob.data as any).find((c: any) => c.challengeId === challengeId);
      assert.equal(entry.config.gameMode, "BO1 Sets-BO3 Legs-SIDO-501");
      assert.notEqual(entry.challenger.displayName, "Unbekannt");
    });

    test("should not let the challenger accept the own challenge", async () => {
      const res = await alice.client.call("2", "POST", `/challenges/${challengeId}/accept`);

      assert.equal(res.status, 403, detail(res));
    });

    test("should only let the challenger cancel", async () => {
      const res = await bob.client.call("2", "DELETE", `/challenges/${challengeId}`);

      assert.equal(res.status, 403, detail(res));
    });

    test("should cancel the challenge", async () => {
      const res = await alice.client.call("2", "DELETE", `/challenges/${challengeId}`);
      assert.equal(res.status, 204, detail(res));

      const forBob = await bob.client.call("2", "GET", "/challenges");
      assert.ok(!idsOf(forBob).includes(challengeId as string), "gone from the lobby");

      const accept = await bob.client.call("2", "POST", `/challenges/${challengeId}/accept`);
      assert.equal(accept.status, 404, detail(accept));
      challengeId = null;
    });

    
  });

  describe("Online Game Tests", () => { 
    //TODO
  });

  // Clean-up: leftover challenge and both accounts
    after(async () => {
      for (const user of [alice, bob]) {
        try {
          if (user === alice && challengeId) {
            await alice.client.call("2", "DELETE", `/challenges/${challengeId}`);
          }
          await user.client.call("1", "DELETE", "/me");
        } catch {
          // best effort
        }
      }
    });
});