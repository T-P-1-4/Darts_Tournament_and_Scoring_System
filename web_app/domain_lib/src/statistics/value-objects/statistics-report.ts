import { TRACKED_VISITS, type StatisticsTotals } from './statistics-totals.js';

// calculated values / important for stats 
export interface StatisticsSummary {
  average: number;                        // 3 dart avg for all thrown darts
  // avg for  3 / 6 / 9 / 12 / 15 / 18 Darts each leg (first 6 visits) 
  da3: number;
  da6: number;
  da9: number;
  da12: number;
  da15: number;
  da18: number;
  bestLeg: number | null;                 // least darts used to win a leg
  dartsPerWonLeg: number | null;          // mean of darts per won leg
  legWinRate: number;                     // leg win rate in percent
  matchWinRate: number;                   // match win rate in percent
}

// Highlights of each player 
export interface StatisticsHighlights {
  shortGames: number;
  visits170Plus: number;
  checkouts100Plus: number;
}

// all for a certain participant raw values 
export interface StatisticsReport {
  totals: StatisticsTotals;
  summary: StatisticsSummary;
  highlights: StatisticsHighlights;
}

// stats of a participant of single game or per tournament
export interface ParticipantStatistics {
  participantId: string;
  playerId: string | null;
  displayName: string;
  report: StatisticsReport;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

// avg over the first visits of each leg
function firstVisitsAverage(totals: StatisticsTotals, visitCount: number): number {
  const count = Math.min(visitCount, TRACKED_VISITS);
  const points = totals.pointsByVisit.slice(0, count).reduce((sum, v) => sum + v, 0);
  const darts = totals.dartsByVisit.slice(0, count).reduce((sum, v) => sum + v, 0);
  return round2(ratio(points * 3, darts));
}

export function summarize(totals: StatisticsTotals): StatisticsSummary {
  return {
    average: round2(ratio(totals.pointsScored * 3, totals.dartsThrown)),
    da3: firstVisitsAverage(totals, 1),
    da6: firstVisitsAverage(totals, 2),
    da9: firstVisitsAverage(totals, 3),
    da12: firstVisitsAverage(totals, 4),
    da15: firstVisitsAverage(totals, 5),
    da18: firstVisitsAverage(totals, 6),
    bestLeg: totals.bestLegDarts,
    dartsPerWonLeg:
      totals.legsWon === 0 ? null : round2(totals.dartsInWonLegs / totals.legsWon),
    legWinRate: round2(ratio(totals.legsWon * 100, totals.legsPlayed)),
    matchWinRate: round2(ratio(totals.matchesWon * 100, totals.matchesPlayed)),
  };
}

export function extractHighlights(totals: StatisticsTotals): StatisticsHighlights {
  return {
    shortGames: totals.shortGames,
    visits170Plus: totals.visits170Plus,
    checkouts100Plus: totals.checkouts100Plus,
  };
}

export function createReport(totals: StatisticsTotals): StatisticsReport {
  return { totals, summary: summarize(totals), highlights: extractHighlights(totals) };
}