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

export interface LegVisitStatistics {
  score: number; // points of visit
  remaining: number;
  usedDarts: number;
  bust: boolean;
}

export interface LegParticipantStatistics {
  participantId: string;
  darts: number;
  points: number;
  average: number; // in this leg
  checkout: number | null;
  visits: LegVisitStatistics[];
}

export interface LegStatistics {
  legNumber: number;
  starterParticipantId: string;
  winnerParticipantId: string | null;
  participants: [LegParticipantStatistics, LegParticipantStatistics];
}

export interface GameStatistics {
  matchId: string;
  tournamentId: string | null;
  playedAt: number;
  result: MatchResult | null;
  legOutcomes: LegOutcome[];
  legs: LegStatistics[];  // data for game review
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

function toLegStatistics(
  leg: LegData,
  legTotals: [StatisticsTotals, StatisticsTotals],
  game: GameData,
): LegStatistics {
  const side = (s: Side): LegParticipantStatistics => {
    const totals = legTotals[s];
    return {
      participantId: game.participants[s].participantId,
      darts: totals.dartsThrown,
      points: totals.pointsScored,
      average:
        totals.dartsThrown === 0 ? 0 : Math.round(((totals.pointsScored * 3) / totals.dartsThrown) * 100) / 100,
      checkout: leg.winner === s && leg.outcome !== null ? leg.outcome.checkoutScore : null,
      visits: leg.visits
        .filter((visit) => visit.side === s)
        .map((visit) => ({
          score: visit.points,
          remaining: visit.remaining,
          usedDarts: visit.usedDarts,
          bust: visit.bust,
        })),
    };
  };

  return {
    legNumber: leg.legNumber,
    starterParticipantId: game.participants[leg.starter].participantId,
    winnerParticipantId: leg.winner === null ? null : game.participants[leg.winner].participantId,
    participants: [side(0), side(1)],
  };
}

// stats of a whole game, base for aggregation
export function calculateGameStatistics(game: GameData): GameStatistics {
  const rules = readGameRules(game.gameMode);
  const legs = splitIntoLegs(game, rules);

  let totals: [StatisticsTotals, StatisticsTotals] = [emptyTotals(), emptyTotals()];
  const legStatistics: LegStatistics[] = [];
  for (const leg of legs) {
    const legTotals = calculateLegStatistics(leg);
    totals = [mergeTotals(totals[0], legTotals[0]), mergeTotals(totals[1], legTotals[1])];
    legStatistics.push(toLegStatistics(leg, legTotals, game));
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
    legs: legStatistics,
    participants: [toParticipant(0), toParticipant(1)],
  };
}