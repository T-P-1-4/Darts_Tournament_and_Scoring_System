import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";

/**
 * End-to-end test against the DEPLOYED app (Pages proxy -> access-worker + tournament-worker + game-worker).
 * One tournament with group stage and KO stage: 8 participants (4 accounts, 4 guests), one of them is
 * removed during the group stage, 6 advance, then the tournament is finished. Every match is played
 * the board device of the tournament enters the visits in the game-worker, the result comes back to the
 * tournament-worker through the queue match-events. A second tournament is cancelled.
 */

const BASE_URL_ACCESS = (
  process.env.BASE_URL_ACCESS ?? "https://tournament.darts-tournament-and-scoring-system.pages.dev/api/identity"
).replace(/\/$/, "");

const BASE_URL_TOURNAMENT = (
  process.env.BASE_URL_TOURNAMENT ?? "https://tournament.darts-tournament-and-scoring-system.pages.dev/api/tournaments"
).replace(/\/$/, "");

const BASE_URL_GAME = (
  process.env.BASE_URL_GAME ?? "https://tournament.darts-tournament-and-scoring-system.pages.dev/api"
).replace(/\/$/, "");

const WS_BASE = BASE_URL_GAME.replace(/^http/, "ws");

const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const PASSWORD = "Sicher#1234";

type ApiData = { [key: string]: any } | null;
type Command =
  | { type: "visit"; score: number; usedDarts: number; isRest: boolean }
  | { type: "undo" }
  | { type: "switchPlayer" };

interface ApiResponse {
  status: number;
  data: ApiData;
}

// Minimal HTTP client with one cookie
class Client {
  session: string | null = null;

  async call(base: string, method: string, path: string, body?: unknown): Promise<ApiResponse> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.session) headers.Cookie = `session=${this.session}`;

    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const text = await response.text();
    let data: ApiData = null;
    try {
      data = text ? (JSON.parse(text) as ApiData) : null;
    } catch {
      data = { raw: text.slice(0, 300) }; 
    }

    const setCookie = response.headers.getSetCookie().find((c) => c.startsWith("session="));
    if (setCookie) this.session = setCookie.slice("session=".length).split(";")[0] || null;

    return { status: response.status, data };
  }
}

/** WebSocket of the board device: collects the messages, `command` sends a command and waits for the answer. */
class GameSocket {
  static all: GameSocket[] = [];

  private ws: WebSocket;
  private unread: any[] = [];
  private waiters: {
    predicate: (m: any) => boolean;
    resolve: (m: any) => void;
    timer: ReturnType<typeof setTimeout>;
  }[] = [];
  private counter = 0;

  constructor(ws: WebSocket) {
    this.ws = ws;
  }

  dumpUnread() {
    console.log("UNREAD WEBSOCKET MESSAGES:", JSON.stringify(this.unread, null, 2));
  }

  // the board device has no login, the secret board id in the url is its proof
  static open(url: string): Promise<GameSocket> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const socket = new GameSocket(ws);
      GameSocket.all.push(socket);

      ws.addEventListener("open", () => resolve(socket));
      ws.addEventListener("error", () => reject(new Error(`WebSocket handshake failed: ${url}`)));
      ws.addEventListener("message", (event) => socket.receive(JSON.parse(String(event.data))));
    });
  }

  private receive(message: any) {
    const index = this.waiters.findIndex((w) => w.predicate(message));
    if (index === -1) {
      this.unread.push(message);
      return;
    }
    const [waiter] = this.waiters.splice(index, 1);
    clearTimeout(waiter.timer);
    waiter.resolve(message);
  }

  waitFor(predicate: (m: any) => boolean, timeoutMs = 8000): Promise<any> {
    const index = this.unread.findIndex(predicate);
    if (index !== -1) return Promise.resolve(this.unread.splice(index, 1)[0]);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.timer !== timer);
        reject(new Error("timeout while waiting for a WebSocket message"));
      }, timeoutMs);
      this.waiters.push({ predicate, resolve, timer });
    });
  }

  command(command: Command): Promise<any> {
    const requestId = `t${++this.counter}`;
    const answer = this.waitFor((m) => m.requestId === requestId && (m.type === "applied" || m.type === "rejected"));
    this.ws.send(JSON.stringify({ type: "command", requestId, command }));
    return answer;
  }

  close() {
    this.ws.close();
  }
}

// shown when an assertion fails: the server's answer
const detail = (res: ApiResponse) => `${res.status} ${JSON.stringify(res.data)}`;

interface User {
  name: string;
  client: Client;
}

const newUser = (letter: string): User => ({ name: `t_${suffix}${letter}`, client: new Client() });
const host = newUser("a");
const players = [host, newUser("b"), newUser("c"), newUser("d")];
const guests: User[] = [1, 2, 3, 4].map((n) => ({ name: `Gast ${suffix} ${n}`, client: new Client() }));
const everybody = [...players, ...guests]; // 4 accounts + 4 guests

// the player who is listed first wins every match, so the outcome does not depend on the draw
const rank = (name: string) => everybody.findIndex((u) => u.name === name);

async function signUp(user: User) {
  const credentials = { username: user.name, password: PASSWORD };
  const reg = await user.client.call(BASE_URL_ACCESS, "POST", "/register", credentials);
  assert.equal(reg.status, 201, `register: ${detail(reg)}`);
  const login = await user.client.call(BASE_URL_ACCESS, "POST", "/login", credentials);
  assert.equal(login.status, 200, `login: ${detail(login)}`);
}

// tournament helpers
const MAIN = crypto.randomUUID();
const GAME_MODE = "BO1 Sets-BO1 Legs-SIDO-201"; // one leg from 201, the board device plays every match
const SETTINGS = {
  format: "GROUP_KNOCKOUT",
  groupSize: 4,
  groupGameMode: GAME_MODE,
  koGameMode: GAME_MODE,
  advancingCount: 6,
};

const api = (user: User, method: string, path: string, body?: unknown) =>
  user.client.call(BASE_URL_TOURNAMENT, method, path, body);
const view = async (id = MAIN) => (await api(host, "GET", `/${id}`)).data as any;
const matchesOf = (v: any): any[] => [...v.groups.flatMap((g: any) => g.matches), ...v.rounds.flatMap((r: any) => r.matches)];
const participantOf = (v: any, name: string) => v.participants.find((p: any) => p.playerName === name);

async function until<T>(check: () => Promise<T | false>, what: string, timeoutMs = 30000): Promise<T> {
  const end = Date.now() + timeoutMs;
  for (; ;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`timeout: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

// playing: the board device enters the visits of both players
const visit = (score: number): Command => ({ type: "visit", score, usedDarts: 3, isRest: false });
const checkout: Command = { type: "visit", score: 0, usedDarts: 2, isRest: true }; // rest 0, as the UI sends it
const INPUTS: Record<"a" | "b", Command[]> = {
  // participant A starts the only leg: A 100, 61 and checkout 40, B scores 45s
  a: [visit(100), visit(45), visit(61), visit(45), checkout],
  b: [visit(45), visit(100), visit(45), visit(61), visit(45), checkout],
};

const boards = new Map<number, string>(); // board number -> secret id of the device
const played = new Set<string>();
async function playMatch(match: any) {
  const boardId = boards.get(match.boardNumber);
  assert.ok(boardId, `board ${match.boardNumber} of the match is known`);

  const winner = rank(match.a.playerName) < rank(match.b.playerName)
    ? "a"
    : "b";

  const socket = await GameSocket.open(
    `${WS_BASE}/games/${match.matchId}/ws?boardId=${boardId}`
  );

  try {
    const sync = await socket.waitFor((m) => m.type === "sync");

    // console.log("INITIAL SYNC MESSAGE:", JSON.stringify(sync, null, 2));

    assert.equal(sync.you, null, "the board device enters for both players");
    assert.equal(sync.tournamentId, MAIN);

    // console.log("INPUT SEQUENCE:", winner, JSON.stringify(INPUTS[winner]));

    for (const input of INPUTS[winner]) {
      const answer = await socket.command(input);

      // console.log("COMMAND RESULT:", JSON.stringify(answer, null, 2));

      if (answer.type !== "applied") {
        throw new Error(
          `Match ${match.matchId}, Board ${match.boardNumber}: ` +
          `Command rejected: ${JSON.stringify(input)} -> ${JSON.stringify(answer)}`
        );
      }
    }

    console.log("ALL COMMANDS APPLIED:", match.matchId);
    socket.dumpUnread();
  } finally {
    socket.close();
  }
}

async function playAll(): Promise<any> {
  for (;;) {
    const current = await view();

    const allMatches = matchesOf(current);

    const open = allMatches.filter(
      (m) => m.status === "NEXT" && !played.has(m.matchId)
    );

    console.log(
      "MATCH STATES:",
      allMatches.map((m) => ({
        id: m.matchId,
        status: m.status,
        board: m.boardNumber
      }))
    );

    if (open.length === 0) {
      const pending = allMatches.some(
        (m) => m.status !== "CLOSED" && m.status !== "CANCELLED"
      );

      if (pending) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }

      return current;
    }

    // all current available games
    for (const match of open) {
      // console.log("PLAYING MATCH:", match.matchId);

      await playMatch(match);

      played.add(match.matchId);

      // console.log("GAME FINISHED:", match.matchId);
    }

    // wait on response of tournament-worker
    await until(async () => {
      const updated = await view();
      const now = matchesOf(updated);

      /* console.log(
        "TOURNAMENT PROGRESS:",
        now.map((m) => ({
          id: m.matchId,
          status: m.status,
          board: m.boardNumber
        }))
      );*/

      return open.every(
        (m) =>
          now.find((x) => x.matchId === m.matchId)?.status === "CLOSED"
      );
    }, "results of the played matches");
  }
}

describe("Tournament Worker E2E", () => {
  before(async () => {
    for (const user of players) await signUp(user);
  });

  describe("Create and register", () => {
    test("should require a login to create a tournament", async () => {
      const res = await new Client().call(BASE_URL_TOURNAMENT, "POST", "", { tournamentId: crypto.randomUUID(), name: "x" });

      assert.equal(res.status, 401, detail(res));
    });

    test("should create a tournament with group and KO stage for 8 participants", async () => {
      const res = await api(host, "POST", "", {
        tournamentId: MAIN,
        name: `Cup ${suffix}`,
        address: { zipCode: "30952", street: "Teststrasse", houseNumber: "1", city: "testcity" },
        scheduledStart: new Date(Date.now() + 86400000).toISOString(),
        maxParticipants: 8,
        settings: SETTINGS,
      });

      assert.equal(res.status, 201, detail(res));
      assert.equal(res.data?.status, "REGISTRATION");
      assert.equal(res.data?.isHost, true);
      assert.equal(res.data?.maxParticipants, 8);
      assert.equal(res.data?.settings.format, "GROUP_KNOCKOUT");
      assert.equal(res.data?.settings.advancingCount, 6);
    });

    test("should show the tournament to everybody, the host gets more", async () => {
      const guest = await new Client().call(BASE_URL_TOURNAMENT, "GET", `/${MAIN}`);
      const asHost = await api(host, "GET", `/${MAIN}`);

      assert.equal(guest.status, 200, detail(guest));
      assert.equal(guest.data?.isHost, false);
      assert.equal(guest.data?.hostBoards, undefined, "no board data for others");
      assert.equal(asHost.data?.isHost, true);
      assert.ok(Array.isArray(asHost.data?.hostBoards));
    });

    test("should register players with an account (username as name)", async () => {
      for (const user of players) {
        const res = await api(user, "POST", `/${MAIN}/participants`, {});

        assert.equal(res.status, 201, detail(res));
        assert.ok(res.data?.me, `${user.name} knows the own participant`);
      }
      const v = await view();
      assert.ok(players.every((u) => participantOf(v, u.name)?.registered === true));
    });

    test("should register players without an account by name", async () => {
      for (const guest of guests) {
        const res = await guest.client.call(BASE_URL_TOURNAMENT, "POST", `/${MAIN}/participants`, { playerName: guest.name });

        assert.equal(res.status, 201, detail(res));
      }
      const v = await view();
      assert.equal(v.participants.length, 8);
      assert.ok(guests.every((u) => participantOf(v, u.name)?.registered === false));
    });

    test("should refuse a second registration, foreign guests and a ninth participant", async () => {
      const twice = await api(players[1], "POST", `/${MAIN}/participants`, {});
      const foreign = await api(players[1], "POST", `/${MAIN}/participants`, { playerName: "Fremder" });
      const ninth = await new Client().call(BASE_URL_TOURNAMENT, "POST", `/${MAIN}/participants`, { playerName: "Zu viel" });

      assert.equal(twice.status, 409, detail(twice));
      assert.equal(foreign.status, 403, detail(foreign));
      assert.equal(ninth.status, 409, detail(ninth));
    });
  });

  describe("Boards", () => {
    test("should let the host add a board", async () => {
      boards.set(1, crypto.randomUUID());
      const res = await api(host, "POST", `/${MAIN}/boards`, { boardId: boards.get(1), number: 1 });

      assert.equal(res.status, 201, detail(res));
      assert.equal(res.data?.accepted, true);
    });

    test("should let a device ask for a board and the host accept it", async () => {
      boards.set(2, crypto.randomUUID());
      const device = new Client();
      const ask = await device.call(BASE_URL_TOURNAMENT, "POST", `/${MAIN}/boards`, { boardId: boards.get(2), number: 2 });
      const taken = await new Client().call(BASE_URL_TOURNAMENT, "POST", `/${MAIN}/boards`, { boardId: crypto.randomUUID(), number: 2 });

      assert.equal(ask.status, 201, detail(ask));
      assert.equal(ask.data?.accepted, false, "waits for the host");
      assert.equal(taken.status, 409, detail(taken));

      const accept = await api(host, "POST", `/${MAIN}/boards/${boards.get(2)}/accept`);
      const status = await device.call(BASE_URL_TOURNAMENT, "GET", `/${MAIN}/boards/${boards.get(2)}`);

      assert.equal(accept.status, 200, detail(accept));
      assert.equal(status.data?.accepted, true);
    });
  });

  describe("Group stage", () => {
    let removed: any;

    test("should only let the host start the tournament", async () => {
      const other = await api(players[1], "POST", `/${MAIN}/start`);
      const res = await api(host, "POST", `/${MAIN}/start`);

      assert.equal(other.status, 403, detail(other));
      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data?.status, "RUNNING");
    });

    test("should draw 2 groups of 4 with round robin matches and a referee", async () => {
      const v = await view();

      assert.equal(v.groups.length, 2);
      assert.ok(v.groups.every((g: any) => g.table.length === 4 && g.matches.length === 6));
      const scheduled = matchesOf(v).filter((m) => m.status === "NEXT");
      assert.ok(scheduled.length >= 1, "matches are scheduled on the boards");
      assert.ok(scheduled.every((m) => m.referee), "every group match has a referee");
    });

    test("should remove a player during the group stage: all his matches are lost", async () => {
      removed = participantOf(await view(), guests[2].name);
      const other = await api(players[1], "DELETE", `/${MAIN}/participants/${removed.participantId}`);
      const res = await api(host, "DELETE", `/${MAIN}/participants/${removed.participantId}`);

      assert.equal(other.status, 403, detail(other));
      assert.equal(res.status, 200, detail(res));
      assert.equal(participantOf(res.data, guests[2].name).withdrawn, true);

      const lost = matchesOf(await view()).filter((m) => m.a.participantId === removed.participantId || m.b.participantId === removed.participantId);
      assert.equal(lost.length, 3);
      for (const match of lost) {
        assert.equal(match.status, "CLOSED", "decided without playing");
        assert.notEqual(match.result.winner, removed.participantId, "the opponent wins");
        assert.match(match.result.result, /^(1:0|0:1)$/);
      }
    });

    test("should play the group stage and show the tables", { timeout: 300000 }, async () => {
      const v = await playAll();

      assert.ok(v.groups.every((g: any) => g.matches.every((m: any) => m.status === "CLOSED")));
      assert.equal(v.rounds.length, 0, "the KO stage waits for the host");
      const table = v.groups.find((g: any) => g.table.some((e: any) => e.participantId === removed.participantId)).table;
      assert.equal(table.at(-1).participantId, removed.participantId, "the removed player is last");
    });
  });

  describe("KO stage", () => {
    test("should let the host start the KO stage: 6 players advance", async () => {
      const early = await api(players[1], "POST", `/${MAIN}/knockout`);
      const res = await api(host, "POST", `/${MAIN}/knockout`);

      assert.equal(early.status, 403, detail(early));
      assert.equal(res.status, 200, detail(res));
      const [first] = res.data?.rounds;
      assert.equal(first.matches.length, 2, "2 matches ...");
      assert.equal(first.byes.length, 2, "... and 2 free rounds");

      const advancing = new Set([...first.byes, ...first.matches.flatMap((m: any) => [m.a.participantId, m.b.participantId])]);
      assert.equal(advancing.size, 6);
      assert.ok(!advancing.has(participantOf(res.data, guests[2].name).participantId), "the removed player is out");
    });

    test("should draw the next rounds automatically and play to the final", { timeout: 300000 }, async () => {
      const v = await playAll();

      assert.equal(v.rounds.length, 3, "quarterfinal, semifinal, final");
      assert.deepEqual(v.rounds.map((r: any) => r.matches.length), [2, 2, 1]);
      assert.ok(matchesOf(v).every((m) => m.status === "CLOSED"));
    });
  });

  describe("Finish", () => {
    test("should end the tournament and set the places", async () => {
      const early = await api(players[1], "POST", `/${MAIN}/end`);
      const res = await api(host, "POST", `/${MAIN}/end`);

      assert.equal(early.status, 403, detail(early));
      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data?.status, "CLOSED");
      assert.ok(res.data?.participants.every((p: any) => p.standing !== null), "everybody has a place");
      assert.equal(participantOf(res.data, host.name).standing, 1, "the best player wins the tournament");
      assert.ok(participantOf(res.data, guests[2].name).standing >= 7, "the removed player is among the last");
    });
  });

  describe("Cancel", () => {
    const CANCEL = crypto.randomUUID();

    test("should cancel a running tournament, only the host may", async () => {
      await api(host, "POST", "", { tournamentId: CANCEL, name: `Cancel ${suffix}`, settings: { format: "GROUP" } });
      await api(host, "POST", `/${CANCEL}/participants`, {});
      await new Client().call(BASE_URL_TOURNAMENT, "POST", `/${CANCEL}/participants`, { playerName: "Gast Cancel" });
      const start = await api(host, "POST", `/${CANCEL}/start`);
      assert.equal(start.status, 200, detail(start));

      const other = await api(players[1], "POST", `/${CANCEL}/cancel`);
      const res = await api(host, "POST", `/${CANCEL}/cancel`);

      assert.equal(other.status, 403, detail(other));
      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data?.status, "CANCELLED");
    });

    test("should not change a cancelled tournament any more", async () => {
      const start = await api(host, "POST", `/${CANCEL}/start`);
      const join = await new Client().call(BASE_URL_TOURNAMENT, "POST", `/${CANCEL}/participants`, { playerName: "Zu spät" });
      const again = await api(host, "POST", `/${CANCEL}/cancel`);

      assert.ok(start.status >= 400, detail(start));
      assert.ok(join.status >= 400, detail(join));
      assert.ok(again.status >= 400, detail(again));
      assert.equal((await view(CANCEL)).status, "CANCELLED");
    });
  });

  // Clean-up: sockets and the accounts 
  after(async () => {
    for (const socket of GameSocket.all) socket.close();

    for (const user of players) {
      try {
        await user.client.call(BASE_URL_ACCESS, "DELETE", "/me");
      } catch {
        // best effort
      }
    }
  });
});