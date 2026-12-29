import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGameStatistics,
  calculatePlayerStatistics,
  calculatePlayerTournamentStatistics,
  calculateTournamentStatistics,
  prepareGame,
  prepareGames,
  prepareTournament,
  type GameRow,
} from '../dist/index.js';

// Helpers 

const visit = (score: number, usedDarts = 3, isRest = false) => ({ score, usedDarts, isRest });
const undo = () => ({ type: 'undo' });
const switchPlayer = () => ({ type: 'switchPlayer' });

// Builds a worker row, participantA = "pA" (player-a), participantB = "pB" (player-b)
function row(options: {
  matchId: string;
  gameMode: string;
  visits: Array<{ type?: string; score?: number; usedDarts?: number; isRest?: boolean }>;
  tournamentId?: string | null;
  status?: string;
  playerA?: string | null;
}): GameRow {
  const tournamentId = options.tournamentId ?? null;
  const playerA = options.playerA === undefined ? 'player-a' : options.playerA;
  return {
    matchId: options.matchId,
    status: options.status ?? 'FINISHED',
    playerAId: playerA,
    playerBId: 'player-b',
    playedAt: 1795593603557,
    tournamentId,
    boardNumber: tournamentId ? 1 : null,
    payload: {
      setup: {
        matchId: options.matchId,
        gameMode: options.gameMode,
        participantA: { participantId: 'pA', playerId: playerA, displayName: 'A' },
        participantB: { participantId: 'pB', playerId: 'player-b', displayName: 'B' },
        tournament: tournamentId ? { tournamentId, boardNumber: 1 } : null,
      },
      commands: options.visits.map((command, index) => ({
        seq: index + 1,
        command: { type: 'visit', ...command },
      })),
    },
  };
}

const MODE_201 = 'BO1 Sets-BO1 Legs-SIDO-201';
const MODE_501 = 'BO1 Sets-BO1 Legs-SIDO-501';

// 201 leg: A scores 100 and 61, then checks out 40 with 2 darts (8 darts total); B scores 45 and 45
const leg201 = () => [visit(100), visit(45), visit(61), visit(45), visit(0, 2, true)];

// 501 leg for A with 15 darts plus checkoutDarts (18 darts => average 83.5), B throws five 26s
const leg501 = (checkoutDarts: number) => [
  visit(100), visit(26), visit(100), visit(26), visit(100), visit(26),
  visit(100), visit(26), visit(60), visit(26), visit(0, checkoutDarts, true),
];

// dummy row like from the game worker (columns: matchId, status, playerA, playerB, JSON, timestamp, tournamentId, board)
const REAL_ROW: GameRow = {
  matchId: 'fe10be7f-7386-4d99-ba22-45ef6e330258',
  status: 'FINISHED',
  playerAId: '815647e2-1831-4f05-9d69-869d6a164914',
  playerBId: '2f4aa263-d7ae-4f23-99d0-f58cc0f1fd2c',
  payload: JSON.stringify({
    setup: {
      matchId: 'fe10be7f-7386-4d99-ba22-45ef6e330258',
      gameMode: 'BO1 Sets-BO1 Legs-SIDO-201',
      participantA: {
        participantId: '4e0251da-e73f-45f7-9abd-f30f65b3be29',
        playerId: '815647e2-1831-4f05-9d69-869d6a164914',
        displayName: 't_mwvu17v56pwa',
      },
      participantB: {
        participantId: '116d6c5d-3ca3-4276-a890-dec9e4a6ba39',
        playerId: '2f4aa263-d7ae-4f23-99d0-f58cc0f1fd2c',
        displayName: 't_mwvu17v56pwb',
      },
      referee: {
        participantId: 'f5606fee-c183-4471-9d7a-1d8aac7988a0',
        playerId: 'bf3f347b-0e2f-4ef7-ab93-38b24f186942',
        displayName: 't_mwvu17v56pwc',
      },
      tournament: { tournamentId: '280929e0-d625-4986-b674-94718d4c4445', boardNumber: 1 },
    },
    commands: [
      { seq: 1, command: { type: 'visit', score: 100, usedDarts: 3, isRest: false } },
      { seq: 2, command: { type: 'visit', score: 45, usedDarts: 3, isRest: false } },
      { seq: 3, command: { type: 'visit', score: 61, usedDarts: 3, isRest: false } },
      { seq: 4, command: { type: 'visit', score: 45, usedDarts: 3, isRest: false } },
      { seq: 5, command: { type: 'visit', score: 0, usedDarts: 2, isRest: true } },
    ],
  }),
  playedAt: 1795593603557,
  tournamentId: '280929e0-d625-4986-b674-94718d4c4445',
  boardNumber: 1,
};

// Tests

describe('Statistics Tests', () => {

  describe('Game Statistics Tests', () => {

    test('should prepare a real worker row and calculate the average, result, and leg outcome', () => {
      const game = prepareGame(REAL_ROW);
      assert.equal(game.tournamentId, '280929e0-d625-4986-b674-94718d4c4445');
      assert.equal(game.participants[0].playerId, '815647e2-1831-4f05-9d69-869d6a164914');
      assert.equal(game.events.length, 5);
      assert.deepEqual(game.events[4], { type: 'visit', score: 0, usedDarts: 2, isRest: true });

      const stats = calculateGameStatistics(game);
      const [a, b] = stats.participants;

      assert.equal(a.report.summary.average, 75.38); // 201 points in 8 darts
      assert.equal(b.report.summary.average, 45); // 90 points in 6 darts
      assert.equal(stats.result?.winner, '4e0251da-e73f-45f7-9abd-f30f65b3be29');
      assert.equal(stats.result?.result, '1:0');
      assert.equal(stats.legOutcomes.length, 1);
      assert.equal(stats.legOutcomes[0].checkoutScore, 40);
      assert.equal(stats.legOutcomes[0].usedDarts, 8);
      assert.equal(a.report.summary.bestLeg, 8);
    });

    test('should calculate visit categories, 3DA/9DA, and highlights (180s, 170+, checkout 100+)', () => {
      // A: 180, 180, checkout 141 (9 darts), B: 26, 60
      const game = prepareGame(
        row({ matchId: 'm', gameMode: MODE_501, visits: [visit(180), visit(26), visit(180), visit(60), visit(0, 3, true)] }),
      );
      const [a, b] = calculateGameStatistics(game).participants;

      assert.equal(a.report.totals.scores180, 2);
      assert.equal(a.report.totals.scores140To179, 1); // Checkout 141 counts as a visit
      assert.equal(a.report.highlights.visits170Plus, 2);
      assert.equal(a.report.highlights.checkouts100Plus, 1);
      assert.equal(a.report.totals.highestCheckout, 141);
      assert.equal(a.report.highlights.shortGames, 1); // 501 in 9 darts
      assert.equal(a.report.summary.da3, 180);
      assert.equal(a.report.summary.da9, 167);
      assert.equal(b.report.totals.scores20To39, 1);
      assert.equal(b.report.totals.scores60To79, 1);
    });

    test('should alternate the starting player across legs and produce a 2:1 result with leg outcomes', () => {
      const visits = [
        ...[visit(100), visit(45), visit(61), visit(45), visit(0, 2, true)], // Leg 1: A wins (8 darts)
        ...[visit(100), visit(50), visit(61), visit(45), visit(0, 1, true)], // Leg 2: B starts and wins (7 darts)
        ...[visit(180), visit(10), visit(0, 1, true)], // Leg 3: A starts and wins (4 darts)
      ];
      const stats = calculateGameStatistics(
        prepareGame(row({ matchId: 'm', gameMode: 'BO1 Sets-BO3 Legs-SIDO-201', visits })),
      );

      assert.equal(stats.result?.winner, 'pA');
      assert.equal(stats.result?.result, '2:1');
      assert.deepEqual(
        stats.legOutcomes.map((o) => [o.legNumber, o.winnerId, o.checkoutScore, o.usedDarts]),
        [[1, 'pA', 40, 8], [2, 'pB', 40, 7], [3, 'pA', 21, 4]],
      );
      assert.equal(stats.participants[0].report.totals.legsWon, 2);
      assert.equal(stats.participants[1].report.totals.legsPlayed, 3);
      assert.equal(stats.participants[0].report.summary.bestLeg, 4);
    });

    test('should count a short game with a leg average of 83.5 (18 darts in 501), but not one with 19 darts', () => {
      const at18 = calculateGameStatistics(prepareGame(row({ matchId: 'm', gameMode: MODE_501, visits: leg501(3) })));
      const at19 = calculateGameStatistics(prepareGame(row({ matchId: 'm', gameMode: MODE_501, visits: leg501(4) })));

      assert.equal(at18.participants[0].report.totals.dartsThrown, 18);
      assert.equal(at18.participants[0].report.highlights.shortGames, 1);
      assert.equal(at19.participants[0].report.totals.dartsThrown, 19);
      assert.equal(at19.participants[0].report.highlights.shortGames, 0);
    });

    test('should leave an unfinished leg without a result while still counting darts, and throw for an invalid game mode', () => {
      const unfinished = calculateGameStatistics(
        prepareGame(row({ matchId: 'm', gameMode: MODE_201, visits: [visit(100), visit(45)] })),
      );

      assert.equal(unfinished.result, null);
      assert.equal(unfinished.legOutcomes.length, 0);
      assert.equal(unfinished.participants[0].report.totals.legsPlayed, 0);
      assert.equal(unfinished.participants[0].report.totals.dartsThrown, 3);
      assert.equal(unfinished.participants[0].report.totals.matchesWon, 0);

      assert.throws(() => calculateGameStatistics(prepareGame(row({ matchId: 'm', gameMode: 'foo', visits: [] }))));
    });

    test('should derive the starting player from the actual throw after undo and switchPlayer commands', () => {
      // Record with undo and two switchPlayer commands after leg 1 (they cancel out, so B starts leg 2)
      const withUndo = calculateGameStatistics(
        prepareGame(
          row({
            matchId: 'm',
            gameMode: 'BO1 Sets-BO3 Legs-SIDO-501',
            visits: [
              visit(125), undo(), visit(125), visit(26), visit(81), visit(125), visit(125),
              visit(25), visit(125), visit(121), visit(0, 2, true),
              switchPlayer(), switchPlayer(),
              visit(125), visit(180),
            ],
          }),
        ),
      );
      assert.equal(withUndo.legOutcomes.length, 1);
      assert.equal(withUndo.legOutcomes[0].checkoutScore, 45);
      assert.equal(withUndo.legOutcomes[0].usedDarts, 14); // undo removed the first visit
      assert.equal(withUndo.participants[0].report.totals.scores180, 0 + 1); // B starts leg 2; A throws the 180
      assert.equal(withUndo.participants[1].report.totals.scores180, 0);

      // switchPlayer before the first visit: B starts and wins leg 1; A then starts leg 2
      const switched = calculateGameStatistics(
        prepareGame(
          row({
            matchId: 'm',
            gameMode: 'BO1 Sets-BO3 Legs-SIDO-201',
            visits: [switchPlayer(), visit(100), visit(45), visit(61), visit(45), visit(0, 2, true), visit(180)],
          }),
        ),
      );
      assert.equal(switched.legOutcomes[0].winnerId, 'pB');
      assert.equal(switched.legOutcomes[0].usedDarts, 8);
      assert.equal(switched.participants[1].report.totals.scores180, 1); // A starts leg 2

      // switchPlayer in the middle of a leg: A throws twice in a row
      const midLeg = calculateGameStatistics(
        prepareGame(row({ matchId: 'm', gameMode: MODE_201, visits: [visit(100), switchPlayer(), visit(45)] })),
      );
      assert.equal(midLeg.participants[0].report.totals.visits, 2);
      assert.equal(midLeg.participants[1].report.totals.visits, 0);
    });

  });

  describe('Tournament Statistics Tests', () => {

    test('should calculate the tournament average as total points per dart and exclude other tournaments and participants without games', () => {
      const tournament = prepareTournament({
        tournamentId: 'T1',
        name: 'Test',
        participants: [
          { participantId: 'pA', playerId: 'player-a', playerName: 'A' },
          { participantId: 'pB', playerId: 'player-b', playerName: 'B' },
          { participantId: 'pC', playerId: null, playerName: 'C', withdrawn: true },
        ],
        groups: [{ matches: [{ matchId: 'm1' }, { matchId: 'm2' }] }],
      });
      const games = prepareGames([
        row({ matchId: 'm1', gameMode: MODE_201, visits: leg201(), tournamentId: 'T1' }),
        row({ matchId: 'm2', gameMode: MODE_501, visits: leg501(3), tournamentId: 'T1' }),
        row({ matchId: 'm3', gameMode: MODE_201, visits: leg201(), tournamentId: 'T2' }), // different tournament
      ]);

      const stats = calculateTournamentStatistics(tournament, games);
      const a = stats.participants.find((p) => p.participantId === 'pA')!;
      const c = stats.participants.find((p) => p.participantId === 'pC')!;

      assert.equal(stats.participants.length, 3);
      assert.equal(a.report.totals.matchesPlayed, 2); // m3 does not belong to T1
      assert.equal(a.report.totals.pointsScored, 702); // 201 + 501
      assert.equal(a.report.totals.dartsThrown, 26); // 8 + 18
      // weighted: 702 * 3 / 26 = 81, not the average of the individual averages (79.44)
      assert.equal(a.report.summary.average, 81);
      assert.equal(a.report.highlights.shortGames, 1);
      assert.equal(c.displayName, 'C');
      assert.equal(c.report.totals.matchesPlayed, 0);
    });

  });

  describe('Player Statistics Tests', () => {

    test('should calculate player statistics overall, within a tournament, and for a player without an account', () => {
      const games = prepareGames([
        row({ matchId: 'm1', gameMode: MODE_201, visits: leg201(), tournamentId: 'T1' }),
        row({ matchId: 'm2', gameMode: MODE_501, visits: leg501(3) }), // game without a tournament
        row({ matchId: 'm3', gameMode: MODE_201, visits: leg201(), tournamentId: 'T1', playerA: null }), // guest as player A
      ]);

      const overall = calculatePlayerStatistics('player-a', games);
      const inTournament = calculatePlayerTournamentStatistics('player-a', 'T1', games);
      const unknown = calculatePlayerStatistics('niemand', games);

      assert.equal(overall.totals.matchesPlayed, 2); // guest game m3 does not count for player-a
      assert.equal(inTournament.totals.matchesPlayed, 1);
      assert.equal(inTournament.totals.dartsThrown, 8);
      assert.equal(calculatePlayerStatistics('player-b', games).totals.matchesPlayed, 3);
      assert.equal(unknown.totals.matchesPlayed, 0);
      assert.equal(unknown.summary.average, 0);
    });

  });

  describe('Preparation Tests', () => {

    test('should prepare tournaments and games with unique match IDs and finished games only', () => {
      const tournament = prepareTournament(
        JSON.stringify({
          tournamentId: 'T1',
          name: 'Test 4',
          participants: [
            { participantId: 'p1', playerId: null, playerName: 'G1', standing: 6, withdrawn: false },
            { participantId: 'p5', playerId: null, playerName: 'G5', standing: 7, withdrawn: true },
          ],
          groups: [{ matches: [{ matchId: 'm1' }, { matchId: 'm2' }] }],
          rounds: [{ matches: [{ matchId: 'm2' }, { matchId: 'm3' }] }],
        }),
      );

      assert.deepEqual(tournament.matchIds, ['m1', 'm2', 'm3']);
      assert.equal(tournament.participants[1].withdrawn, true);
      assert.equal(tournament.participants[0].standing, 6);

      const games = prepareGames([
        row({ matchId: 'a', gameMode: MODE_201, visits: leg201() }),
        row({ matchId: 'b', gameMode: MODE_201, visits: leg201(), status: 'RUNNING' }),
      ]);
      assert.deepEqual(games.map((g) => g.matchId), ['a']);
    });

  });

});