// amount of trackes visits to calculate the avgs example 6 visists are the first 18 darts
export const TRACKED_VISITS = 6;
 
// saves only raw data avg through more games is sum(points) / sum(darts)*3
export interface StatisticsTotals {
  matchesPlayed: number;
  matchesWon: number;
  legsPlayed: number;
  legsWon: number;
  setsWon: number;
  visits: number;
  dartsThrown: number;
  pointsScored: number;
 
  // points per visit index 0 = 1. Visit ... 5 = 6. Visit
  pointsByVisit: number[];
  // darts of visit same index 
  dartsByVisit: number[];
 
  // darts used in won legs
  dartsInWonLegs: number;
  // least amount on used darts for a leg win
  bestLegDarts: number | null;
 
  highestVisit: number;
  highestCheckout: number;
 
  // visit classes disjunct
  scores180: number;
  scores140To179: number;
  scores100To139: number;
  scores80To99: number;
  scores60To79: number;
  scores40To59: number;
  scores20To39: number;
  scoresBelow20: number;
 
  busts: number;
 
  // Highlights
  shortGames: number;
  visits170Plus: number;
  checkouts100Plus: number;
}
 
export function emptyTotals(): StatisticsTotals {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    legsPlayed: 0,
    legsWon: 0,
    setsWon: 0,
    visits: 0,
    dartsThrown: 0,
    pointsScored: 0,
    pointsByVisit: new Array<number>(TRACKED_VISITS).fill(0),
    dartsByVisit: new Array<number>(TRACKED_VISITS).fill(0),
    dartsInWonLegs: 0,
    bestLegDarts: null,
    highestVisit: 0,
    highestCheckout: 0,
    scores180: 0,
    scores140To179: 0,
    scores100To139: 0,
    scores80To99: 0,
    scores60To79: 0,
    scores40To59: 0,
    scores20To39: 0,
    scoresBelow20: 0,
    busts: 0,
    shortGames: 0,
    visits170Plus: 0,
    checkouts100Plus: 0,
  };
}
 
function minNullable(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}
 
function addArrays(a: number[], b: number[]): number[] {
  return a.map((value, index) => value + b[index]);
}
 
// ussed for putting totals together
export function mergeTotals(a: StatisticsTotals, b: StatisticsTotals): StatisticsTotals {
  return {
    matchesPlayed: a.matchesPlayed + b.matchesPlayed,
    matchesWon: a.matchesWon + b.matchesWon,
    legsPlayed: a.legsPlayed + b.legsPlayed,
    legsWon: a.legsWon + b.legsWon,
    setsWon: a.setsWon + b.setsWon,
    visits: a.visits + b.visits,
    dartsThrown: a.dartsThrown + b.dartsThrown,
    pointsScored: a.pointsScored + b.pointsScored,
    pointsByVisit: addArrays(a.pointsByVisit, b.pointsByVisit),
    dartsByVisit: addArrays(a.dartsByVisit, b.dartsByVisit),
    dartsInWonLegs: a.dartsInWonLegs + b.dartsInWonLegs,
    bestLegDarts: minNullable(a.bestLegDarts, b.bestLegDarts),
    highestVisit: Math.max(a.highestVisit, b.highestVisit),
    highestCheckout: Math.max(a.highestCheckout, b.highestCheckout),
    scores180: a.scores180 + b.scores180,
    scores140To179: a.scores140To179 + b.scores140To179,
    scores100To139: a.scores100To139 + b.scores100To139,
    scores80To99: a.scores80To99 + b.scores80To99,
    scores60To79: a.scores60To79 + b.scores60To79,
    scores40To59: a.scores40To59 + b.scores40To59,
    scores20To39: a.scores20To39 + b.scores20To39,
    scoresBelow20: a.scoresBelow20 + b.scoresBelow20,
    busts: a.busts + b.busts,
    shortGames: a.shortGames + b.shortGames,
    visits170Plus: a.visits170Plus + b.visits170Plus,
    checkouts100Plus: a.checkouts100Plus + b.checkouts100Plus,
  };
}
 
export function sumTotals(list: StatisticsTotals[]): StatisticsTotals {
  return list.reduce(mergeTotals, emptyTotals());
}