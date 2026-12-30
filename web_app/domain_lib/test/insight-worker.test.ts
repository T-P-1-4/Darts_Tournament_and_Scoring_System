import { before, describe, test } from "node:test";
import assert from "node:assert/strict";

//
// End-to-end test against the DEPLOYED app (Pages proxy -> insight-worker -> access-worker + D1 of game- and tournament-worker)
// The test reads one existing, tournament and checks the statistics against each other: the participants
// and players are taken from the tournament stats

const BASE_URL_INSIGHT = (
  process.env.BASE_URL_INSIGHT ?? "https://thesis-submission.darts-tournament-and-scoring-system.pages.dev/api/insight"
).replace(/\/$/, "");

const TOURNAMENT_ID = "0c274caa-4f36-42d4-b461-fdede736779d"; //real tournament of a testaccount
const SESSION = process.env.INSIGHT_TEST_SESSION ?? null;

type ApiData = any;
interface ApiResponse {
  status: number;
  data: ApiData;
  headers: Headers;
}
class Client {
  session: string | null;

  constructor(session: string | null = null) {
    this.session = session;
  }

  async call(method: string, path: string): Promise<ApiResponse> {
    const headers: Record<string, string> = {};

    if (this.session) {
      headers.Cookie = `session=${this.session}`;
    }

    const response = await fetch(`${BASE_URL_INSIGHT}${path}`, {
      method,
      headers,
    });

    const text = await response.text();
    let data: ApiData = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text.slice(0, 300) };
    }

    return {
      status: response.status,
      data,
      headers: response.headers,
    };
  }
}

const anonymous = new Client();
const loggedIn = new Client(SESSION);

const detail = (res: ApiResponse) => `${res.status} ${JSON.stringify(res.data).slice(0, 300)}`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const round2 = (value: number) => Math.round(value * 100) / 100;
const tournamentPath = (suffix: string) => `/tournaments/${TOURNAMENT_ID}${suffix}`;

describe("Insight Worker E2E", () => {
  let stats: ApiData; // cumulated stats of the tournament
  let matchList: ApiData[]; // all matches of the tournament
  let players: ApiData[]; // participants with an account, derived from the stats

  before(async () => {
    const statsRes = await anonymous.call("GET", tournamentPath("/stats"));
    assert.equal(statsRes.status, 200, `tournament ${TOURNAMENT_ID} has to exist: ${detail(statsRes)}`);
    const matchesRes = await anonymous.call("GET", tournamentPath("/matches"));
    assert.equal(matchesRes.status, 200, detail(matchesRes));

    stats = statsRes.data;
    matchList = matchesRes.data;
    players = stats.participants.filter((p: ApiData) => p.playerId !== null);
  });

  describe("Routing and access", () => {
    test("should return 404 for a route the proxy does not expose", async () => {
      const res = await anonymous.call("GET", "/nope");

      assert.equal(res.status, 404, detail(res));
    });

    test("should only allow GET", async () => {
      const res = await anonymous.call("POST", tournamentPath("/stats"));

      assert.equal(res.status, 405, detail(res));
      assert.equal(res.headers.get("allow"), "GET");
    });

    test("should return 404 for an unknown tournament", async () => {
      const res = await anonymous.call("GET", `/tournaments/${crypto.randomUUID()}/stats`);

      assert.equal(res.status, 404, detail(res));
    });

    test("should require a login for the own data", async () => {
      for (const route of ["stats", "matches", "match-win-rate", "leg-win-rate", "export"]) {
        const res = await anonymous.call("GET", `/me/${route}`);

        assert.equal(res.status, 401, `${route}: ${detail(res)}`);
      }
    });
  });

  describe("Tournament statistics", () => {
    test("should return the cumulated stats of all participants", () => {
      assert.equal(stats.tournamentId, TOURNAMENT_ID);
      assert.ok(stats.participants.length > 0, "tournament has participants");
      for (const p of stats.participants) {
        assert.equal(typeof p.participantId, "string");
        assert.equal(typeof p.displayName, "string");
        assert.equal(typeof p.report.summary.average, "number");
        assert.equal(typeof p.report.totals.dartsThrown, "number");
      }
    });

    test("should derive the players with an account from the participants", () => {
      const ids = players.map((p) => p.playerId);

      assert.equal(new Set(ids).size, ids.length, "every account player is one participant");
    });

    test("should list every match with both participants, average and result", () => {
      const known = new Set(stats.participants.map((p: ApiData) => p.participantId));

      assert.ok(matchList.length > 0, "tournament has finished matches");
      for (const match of matchList) {
        assert.equal(match.participants.length, 2);
        assert.ok(match.participants.every((p: ApiData) => known.has(p.participantId)));
        assert.ok(match.participants.every((p: ApiData) => typeof p.average === "number"));
        if (match.result) {
          assert.ok(match.participants.some((p: ApiData) => p.participantId === match.result.winner));
        }
      }
      assert.equal(
        matchList.length * 2,
        sum(stats.participants.map((p: ApiData) => p.report.totals.matchesPlayed)),
      );
    });

    test("should count exactly one match win for every match with a result", () => {
      const wins = sum(stats.participants.map((p: ApiData) => p.report.totals.matchesWon));

      assert.equal(wins, matchList.filter((m) => m.result).length);
    });

    test("should list the matches of a participant", async () => {
      const played = stats.participants.filter((p: ApiData) => p.report.totals.matchesPlayed > 0);

      for (const p of played.slice(0, 4)) {
        const res = await anonymous.call("GET", tournamentPath(`/participants/${p.participantId}/matches`));

        assert.equal(res.status, 200, detail(res));
        assert.equal(res.data.length, p.report.totals.matchesPlayed, p.displayName);
        assert.ok(res.data.every((m: ApiData) => m.participants.some((x: ApiData) => x.participantId === p.participantId)));
        if (p.playerId) {
          assert.ok(res.data.every((m: ApiData) => m.participants.some((x: ApiData) => x.playerId === p.playerId)));
        }
      }
    });

    test("should show the highlights per participant", async () => {
      const res = await anonymous.call("GET", tournamentPath("/highlights"));

      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data.participants.length, stats.participants.length);
      for (const p of stats.participants) {
        const row = res.data.participants.find((h: ApiData) => h.participantId === p.participantId);

        assert.ok(row, `${p.displayName} has a highlights row`);
        assert.equal(row.playerName, p.displayName);
        assert.equal(row.shortGames, p.report.highlights.shortGames);
        assert.equal(row.visits170Plus, p.report.highlights.visits170Plus);
        assert.equal(row.checkouts100Plus, p.report.highlights.checkouts100Plus);
      }
    });

    test("should calculate the overall average as the mean of the participant averages", async () => {
      const res = await anonymous.call("GET", tournamentPath("/average"));
      const rated = stats.participants.filter((p: ApiData) => p.report.totals.dartsThrown > 0);
      const expected = round2(sum(rated.map((p: ApiData) => p.report.summary.average)) / rated.length);

      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data.average, expected);
      assert.equal(res.data.participantsCounted, rated.length);
    });
  });

  describe("Single match", () => {
    test("should return all stats of a tournament match without a login", async () => {
      const match = matchList[0];
      const res = await anonymous.call("GET", `/matches/${match.matchId}`);

      assert.equal(res.status, 200, detail(res));
      assert.equal(res.data.tournamentId, TOURNAMENT_ID);
      assert.deepEqual(res.data.result, match.result);
      assert.deepEqual(
        res.data.participants.map((p: ApiData) => p.report.summary.average),
        match.participants.map((p: ApiData) => p.average),
      );
      // every finished leg has exactly one winner
      assert.equal(
        res.data.legOutcomes.length,
        sum(res.data.participants.map((p: ApiData) => p.report.totals.legsWon)),
      );
    });

    test("should return 404 for an unknown match", async () => {
      const res = await anonymous.call("GET", `/matches/${crypto.randomUUID()}`);

      assert.equal(res.status, 404, detail(res));
    });
  });

  describe("Own data", { skip: SESSION === null ? "set INSIGHT_TEST_SESSION to run" : false }, () => {
    let myStats: ApiData;
    let myMatches: ApiData[];

    before(async () => {
      const statsRes = await loggedIn.call("GET", "/me/stats");
      const matchesRes = await loggedIn.call("GET", "/me/matches");
      assert.equal(statsRes.status, 200, detail(statsRes));
      assert.equal(matchesRes.status, 200, detail(matchesRes));

      myStats = statsRes.data;
      myMatches = matchesRes.data;
    });

    test("should return the stats of the logged in player", () => {
      assert.equal(typeof myStats.summary.average, "number");
      assert.equal(myStats.totals.matchesPlayed, myMatches.length);
    });

    test("should return the win rates matching the stats", async () => {
      const matchRate = await loggedIn.call("GET", "/me/match-win-rate");
      const legRate = await loggedIn.call("GET", "/me/leg-win-rate");

      assert.equal(matchRate.status, 200, detail(matchRate));
      assert.equal(matchRate.data.played, myStats.totals.matchesPlayed);
      assert.equal(matchRate.data.won, myStats.totals.matchesWon);
      assert.equal(matchRate.data.rate, myStats.summary.matchWinRate);
      assert.equal(legRate.status, 200, detail(legRate));
      assert.equal(legRate.data.played, myStats.totals.legsPlayed);
      assert.equal(legRate.data.won, myStats.totals.legsWon);
    });

    test("should scope the stats to the tournament and match the participant", async (t) => {
      const res = await loggedIn.call("GET", `/me/stats?tournamentId=${TOURNAMENT_ID}`);
      assert.equal(res.status, 200, detail(res));
      if (res.data.totals.matchesPlayed === 0) return t.skip("the logged in player did not play in this tournament");

      // the logged in player is the account participant with identical totals
      const mine = players.find((p) => JSON.stringify(p.report.totals) === JSON.stringify(res.data.totals));
      assert.ok(mine, "tournament stats of the player equal the stats of one participant");

      const inTournament = myMatches.filter((m) => m.tournamentId === TOURNAMENT_ID).map((m) => m.matchId);
      const ofParticipant = await anonymous.call("GET", tournamentPath(`/participants/${mine.participantId}/matches`));
      assert.deepEqual(
        [...inTournament].sort(),
        ofParticipant.data.map((m: ApiData) => m.matchId).sort(),
      );
    });

    test("should export the own data as JSON download", async () => {
      const res = await loggedIn.call("GET", "/me/export");

      assert.equal(res.status, 200, detail(res));
      assert.match(res.headers.get("content-disposition") ?? "", /attachment/);
      assert.equal(typeof res.data.playerId, "string");
      assert.equal(res.data.games.length, myMatches.length);
      assert.ok(Array.isArray(res.data.hostedTournaments));
      if (res.data.games.length > 0) {
        assert.ok(Array.isArray(res.data.games[0].events));
        assert.equal(res.data.games[0].participants.length, 2);
      }
    });
  });
});