import { MatchResult, type LegOutcome } from '../../shared/index.js';
import type { GameData } from '../contracts/game-data.js';
import { readGameRules, type GameRules } from '../value-objects/game-rules.js';
import { createReport, type ParticipantStatistics } from '../value-objects/statistics-report.js';
import {
  emptyTotals,
  mergeTotals,
  type StatisticsTotals,
} from '../value-objects/statistics-totals.js';
import {
  calculateLegStatistics,
  splitIntoLegs,
  toParticipantId,
  type LegData,
  type Side,
} from './leg-statistics.js';

export interface GameStatistics {
  matchId: string;
  tournamentId: string | null;
  playedAt: number;
  result: MatchResult | null;
  legOutcomes: LegOutcome[];
  participants: [ParticipantStatistics, ParticipantStatistics];
}

interface GameScore {
  winner: Side | null;
  sets: [number, number];
  legs: [number, number];
}

// gets winner and result by data from worker
function determineScore(legs: LegData[], rules: GameRules): GameScore {
  const legsInSet: [number, number] = [0, 0];
  const sets: [number, number] = [0, 0];

  for (const leg of legs) {
    if (leg.winner === null) continue;
    legsInSet[leg.winner] += 1;
    if (legsInSet[leg.winner] >= rules.config.legsToWin) {
      sets[leg.winner] += 1;
      const finishedSet: [number, number] = [legsInSet[0], legsInSet[1]];
      legsInSet[0] = 0;
      legsInSet[1] = 0;
      if (sets[leg.winner] >= rules.config.setsToWin) {
        return { winner: leg.winner, sets, legs: finishedSet };
      }
    }
  }
  return { winner: null, sets, legs: legsInSet };
}

// Format of match result depends on how many sets are played
function formatResult(
  score: GameScore,
  rules: GameRules
): string {
  const [legsA, legsB] = score.legs;

  if (rules.config.setsToWin <= 1) {
    return `${legsA}:${legsB}`;
  }

  const [setsA, setsB] = score.sets;

  return `${setsA} (${legsA}) : ${setsB} (${legsB})`;
}

// stats of a whole game, base for aggregation
export function calculateGameStatistics(game: GameData): GameStatistics {
  const rules = readGameRules(game.gameMode);
  const legs = splitIntoLegs(game, rules);

  let totals: [StatisticsTotals, StatisticsTotals] = [emptyTotals(), emptyTotals()];
  for (const leg of legs) {
    const legTotals = calculateLegStatistics(leg);
    totals = [mergeTotals(totals[0], legTotals[0]), mergeTotals(totals[1], legTotals[1])];
  }

  const score = determineScore(legs, rules);
  totals[0].matchesPlayed = 1;
  totals[1].matchesPlayed = 1;
  totals[0].setsWon = score.sets[0];
  totals[1].setsWon = score.sets[1];
  if (score.winner !== null) totals[score.winner].matchesWon = 1;

  const toParticipant = (side: Side): ParticipantStatistics => ({
    participantId: game.participants[side].participantId,
    playerId: game.participants[side].playerId,
    displayName: game.participants[side].displayName,
    report: createReport(totals[side]),
  });

  return {
    matchId: game.matchId,
    tournamentId: game.tournamentId,
    playedAt: game.playedAt,
    result:
      score.winner === null
        ? null
        : MatchResult.create({
            winner: toParticipantId(game.participants[score.winner].participantId),
            result: formatResult(score, rules),
          }),
    legOutcomes: legs.flatMap((leg) => (leg.outcome === null ? [] : [leg.outcome])),
    participants: [toParticipant(0), toParticipant(1)],
  };
}