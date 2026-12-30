import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { MatchSession } from "../../backend/game-worker/src/match-session.ts";
import type { Command } from "../../backend/game-worker/src/match-session.ts";

// End-to-end test against the DEPLOYED app (Pages proxy -> access-worker + game-worker)
// Creates two throw-away accounts and a challenge, cancels it and deletes everything again
// Register / login / delete are only set-up and clean-up here, they are covered by the access test


const BASE_URL_ACCESS = (
  process.env.BASE_URL_ACCESS ?? "https://thesis-submission.darts-tournament-and-scoring-system.pages.dev/api/identity"
).replace(/\/$/, "");

const BASE_URL_GAME = (
  process.env.BASE_URL_GAME ?? "https://thesis-submission.darts-tournament-and-scoring-system.pages.dev/api"
).replace(/\/$/, "");

const WS_BASE = BASE_URL_GAME.replace(/^http/, "ws");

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

// WebSocket client for the tests: collects every message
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

  static open(url: string, session: string): Promise<GameSocket> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, { headers: { Cookie: `session=${session}` } } as any);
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
    const answer = this.waitFor(
      (m) => m.requestId === requestId && (m.type === "applied" || m.type === "rejected")
    );
    this.ws.send(JSON.stringify({ type: "command", requestId, command }));
    return answer;
  }

  close() {
    this.ws.close();
  }
}

// shown when an assertion fails, the server's answer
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

// game commands 
const visit = (score: number): Command => ({ type: "visit", score, usedDarts: 3, isRest: false });
// checkout 
const checkout = (darts = 2): Command => ({ type: "visit", score: 0, usedDarts: darts, isRest: true });
const UNDO: Command = { type: "undo" };

// Rebuilds match and legs from the command log
function reconstruct(sync: any) {
  const session = new MatchSession({
    matchId: sync.matchId,
    gameMode: sync.config.gameMode,
    participantA: sync.participantA,
    participantB: sync.participantB,
  });

  const legs: any[] = [];
  let visits: Command[] = [];
  for (const { command } of sync.commands as { seq: number; command: Command }[]) {
    const events = session.apply(command) as any[];
    if (command.type === "visit") visits.push(command);
    if (command.type === "undo") visits.pop();

    for (const event of events) {
      if (event.type === "LegFinished") {
        legs.push({
          legNumber: event.legNumber,
          winnerId: event.winnerId,
          checkoutScore: event.checkoutScore,
          usedDarts: event.usedDarts,
          visits,
        });
        visits = [];
      }
    }
  }
  return { session, legs };
}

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

      // names come from the access-worker (AccessRpc.getUsernames)
      const entry = (forBob.data as any).find((c: any) => c.challengeId === challengeId);
      assert.equal(entry.gameMode, "BO1 Sets-BO3 Legs-SIDO-501");
      assert.equal(entry.displayName, alice.name);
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
    // Best of 3 sets, best of 3 legs from 201: short legs, but sets and legs are really counted
    // Planned course (leg: starter -> winner), legs are started alternately over the whole match:
    //   set 1:  1 alice -> alice,  2 bob -> alice                      sets 1:0
    //   set 2:  3 alice -> bob,    4 bob -> alice,   5 alice -> bob    sets 1:1
    //   set 3:  6 bob -> alice,    7 alice -> alice                    sets 2:1, finished
    const GAME_CONFIG = { sets: 3, legs: 3, startMode: "SI", endMode: "DO", startScore: 201 };

    interface Seat {
      user: User;
      sock: GameSocket;
      participantId: string;
    }

    let gameChallengeId: string | null = null;
    let matchId = "";
    let waiting: GameSocket;          // the challenger waits for an opponent
    let seatA: Seat;                  // alice = challenger = participant A
    let seatB: Seat;                  // bob = participant B
    let mirror: MatchSession;         // local copy of the match, fed with every confirmed command
    let seq = 0;                      // last sequence number of the server
    const applied: Command[] = [];

    const otherSeat = (seat: Seat) => (seat === seatA ? seatB : seatA);
    const activeSeat = () => (mirror.leg.activePlayer() === seatA.participantId ? seatA : seatB);
    const counts = () => ({
      sets: [mirror.match.countSetWins(seatA.participantId), mirror.match.countSetWins(seatB.participantId)],
      legs: [mirror.match.countLegWins(seatA.participantId), mirror.match.countLegWins(seatB.participantId)],
    });

    // sends a command, checks the sequence number
    async function enter(seat: Seat, command: Command) {
      const answer = await seat.sock.command(command);
      assert.equal(answer.type, "applied", `${JSON.stringify(command)} -> ${JSON.stringify(answer)}`);
      assert.equal(answer.seq, ++seq, "sequence number");

      const echo = await otherSeat(seat).sock.waitFor((m) => m.type === "applied" && m.seq === answer.seq);
      assert.deepEqual(echo.command, command, "opponent received the same command");

      mirror.apply(command);
      applied.push(command);
    }

    async function expectRejected(seat: Seat, command: Command, reason?: RegExp) {
      const answer = await seat.sock.command(command);
      assert.equal(answer.type, "rejected", `${JSON.stringify(command)} -> ${JSON.stringify(answer)}`);
      if (reason) assert.match(answer.reason, reason);
    }

    // plays one leg from 201: the winner needs 100, 61 and a checkout of 40, the loser scores 45s
    async function playLeg(winner: Seat) {
      const winnerInputs = [visit(100), visit(61), checkout()];
      const loserInputs = [visit(45), visit(45), visit(45)];

      let turn = activeSeat();
      while (winnerInputs.length > 0) {
        const inputs = turn === winner ? winnerInputs : loserInputs;
        await enter(turn, inputs.shift() as Command);
        turn = otherSeat(turn);
      }
    }

    test("should create a challenge and wait for an opponent", async () => {
      const res = await alice.client.call("2", "POST", "/challenges", { body: GAME_CONFIG });
      assert.equal(res.status, 201, detail(res));
      gameChallengeId = res.data?.challengeId;

      waiting = await GameSocket.open(
        `${WS_BASE}/challenges/${gameChallengeId}/ws`,
        alice.client.session as string
      );
    });

    test("should start the game when bob accepts and tell the waiting challenger", async () => {
      const res = await bob.client.call("2", "POST", `/challenges/${gameChallengeId}/accept`);
      assert.equal(res.status, 200, detail(res));
      matchId = res.data?.matchId;
      assert.match(matchId, UUID);

      const accepted = await waiting.waitFor((m) => m.type === "accepted");
      assert.equal(accepted.matchId, matchId);
      gameChallengeId = null;
    });

    test("should let both players join an empty match", async () => {
      const aliceSocket = await GameSocket.open(`${WS_BASE}/games/${matchId}/ws`, alice.client.session as string);
      const bobSocket = await GameSocket.open(`${WS_BASE}/games/${matchId}/ws`, bob.client.session as string);
      const syncA = await aliceSocket.waitFor((m) => m.type === "sync");
      const syncB = await bobSocket.waitFor((m) => m.type === "sync");

      assert.equal(syncA.matchId, matchId);
      assert.equal(syncA.config.gameMode, "BO3 Sets-BO3 Legs-SIDO-201");
      assert.deepEqual(syncA.commands, []);
      assert.equal(syncA.participantA.displayName, alice.name); // the challenger is participant A
      assert.equal(syncA.participantB.displayName, bob.name);
      assert.equal(syncA.you, syncA.participantA.participantId);
      assert.equal(syncB.you, syncB.participantB.participantId);

      seatA = { user: alice, sock: aliceSocket, participantId: syncA.you };
      seatB = { user: bob, sock: bobSocket, participantId: syncB.you };
      mirror = new MatchSession({
        matchId: syncA.matchId,
        gameMode: syncA.config.gameMode,
        participantA: syncA.participantA,
        participantB: syncA.participantB,
      });
    });

    test("should reject input of the player who is not on turn", async () => {
      // leg 1 is started by the challenger
      await expectRejected(seatB, visit(45), /Not your turn/);
    });

    test("should reject illegal input", async () => {
      await expectRejected(seatA, { type: "visit", score: 45, usedDarts: 4, isRest: false }, /Darts/);
      await expectRejected(seatA, visit(181));
    });

    test("should apply input of the player on turn and show it to both players", async () => {
      await enter(seatA, visit(100));
      await enter(seatB, visit(45));

      assert.equal(mirror.leg.activePlayer(), seatA.participantId);
    });

    test("should only let a player undo the own last visit", async () => {
      // the last visit is bob's
      await expectRejected(seatA, UNDO, /own last visit/);
      await enter(seatB, UNDO);

      // now alice's visit is the last one
      await expectRejected(seatB, UNDO, /own last visit/);
      await enter(seatA, UNDO);

      // nothing left to undo
      assert.equal(mirror.leg.visitList.length, 0);
      await expectRejected(seatA, UNDO);
      await expectRejected(seatB, UNDO);
    });

    test("should undo several visits, alternating between both players", async () => {
      let seat = seatA;
      for (const input of [visit(100), visit(45), visit(61), visit(30)]) {
        await enter(seat, input);
        seat = otherSeat(seat);
      }

      // every undo is done by the owner of the last visit: bob, alice, bob, alice
      const undoneBy: string[] = [];
      while (mirror.leg.visitList.length > 0) {
        const last = mirror.leg.visitList.at(-1);
        const owner = last.participantId === seatA.participantId ? seatA : seatB;
        undoneBy.push(owner.user.name);
        await enter(owner, UNDO);
      }

      assert.deepEqual(undoneBy, [bob.name, alice.name, bob.name, alice.name]);
      assert.equal(mirror.leg.activePlayer(), seatA.participantId, "alice starts leg 1 again");
    });

    test("should play set 1: alice wins 2:0, the starter changes every leg", async () => {
      await playLeg(seatA); // leg 1, alice starts and wins
      assert.deepEqual(counts(), { sets: [0, 0], legs: [1, 0] }, "after leg 1");
      assert.equal(mirror.leg.activePlayer(), seatB.participantId, "bob starts leg 2");

      await playLeg(seatA); // leg 2, bob starts, alice wins
      // legs are counted per set: after the set they start at 0:0 again
      assert.deepEqual(counts(), { sets: [1, 0], legs: [0, 0] }, "after set 1");
    });

    test("should play set 2: bob wins 2:1 after a leg-score of 1:1", async () => {
      await playLeg(seatB); // leg 3
      assert.deepEqual(counts(), { sets: [1, 0], legs: [0, 1] }, "after leg 3");

      await playLeg(seatA); // leg 4
      assert.deepEqual(counts(), { sets: [1, 0], legs: [1, 1] }, "after leg 4");

      await playLeg(seatB); // leg 5
      assert.deepEqual(counts(), { sets: [1, 1], legs: [0, 0] }, "after set 2");
    });

    test("should play set 3 and finish the match: alice wins 2:1 in sets", async () => {
      await playLeg(seatA); // leg 6, bob starts
      assert.deepEqual(counts(), { sets: [1, 1], legs: [1, 0] }, "after leg 6");

      await playLeg(seatA); // leg 7
      assert.equal(mirror.match.countSetWins(seatA.participantId), 2);
      assert.equal(mirror.match.countSetWins(seatB.participantId), 1);
      assert.ok(mirror.isFinished, "match is finished");
    });

    test("should reject any input after the match is finished", async () => {
      await expectRejected(seatA, visit(45));
      await expectRejected(seatB, visit(45));
    });

    test("should reconstruct the whole match from the backend data", async () => {
      // a new connection, like a page reload: the backend sends its complete command log
      const fresh = await GameSocket.open(`${WS_BASE}/games/${matchId}/ws`, bob.client.session as string);
      const sync = await fresh.waitFor((m) => m.type === "sync");

      assert.equal(sync.commands.length, applied.length, "nothing lost, nothing rejected stored");
      sync.commands.forEach((entry: any, index: number) => {
        assert.equal(entry.seq, index + 1);
        assert.deepEqual(entry.command, applied[index]);
      });

      const { session, legs } = reconstruct(sync);
      const idA = seatA.participantId;
      const idB = seatB.participantId;

      assert.ok(session.isFinished);
      assert.equal(session.match.countSetWins(idA), 2);
      assert.equal(session.match.countSetWins(idB), 1);

      assert.equal(legs.length, 7);
      assert.deepEqual(legs.map((l) => l.legNumber), [1, 2, 3, 4, 5, 6, 7]);
      assert.deepEqual(legs.map((l) => l.winnerId), [idA, idA, idB, idA, idB, idA, idA]);
      assert.ok(legs.every((l) => l.checkoutScore === 40), "every leg was checked out with 40");
      // the winner needs 3 visits, the loser 2 (winner started) or 3 (loser started), undone visits are gone
      assert.deepEqual(legs.map((l) => l.visits.length), [5, 6, 6, 6, 6, 6, 5]);
    });
  });

  // Clean-up: sockets, leftover challenge and both accounts
  after(async () => {
    for (const socket of GameSocket.all) socket.close();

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