import { LegOutcome, type ParticipantId } from '../../shared/index.js';
import type { GameData } from '../contracts/game-data.js';
import type { GameRules } from '../value-objects/game-rules.js';
import {
  TRACKED_VISITS,
  emptyTotals,
  type StatisticsTotals,
} from '../value-objects/statistics-totals.js';

export type Side = 0 | 1; // 0 = participantA, 1 = participantB

// minimum avg of a shortgame (standart 18 darts for 501)
export const SHORT_GAME_MIN_AVERAGE = 83.5;

// use id to recreate participants
export function toParticipantId(id: string): ParticipantId {
  return id as ParticipantId;
}

// visit inclusive result
export interface ResolvedVisit {
  side: Side;
  points: number;
  usedDarts: number;
  bust: boolean;
  checkout: boolean;
  remaining: number;
}

export interface LegData {
  legNumber: number;
  starter: Side;
  visits: ResolvedVisit[];
 outcome: LegOutcome | null;
  // side of kegwinner is outcome.winnerId
  winner: Side | null;
}

export const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);

// recreates legs badsed on visits
export function splitIntoLegs(game: GameData, rules: GameRules): LegData[] {
  const legs: LegData[] = [];
  let turn: Side = 0; // initial player A begins
  let remaining: [number, number] = [rules.startScore, rules.startScore];
  let current: LegData = { legNumber: 1, starter: turn, visits: [], outcome: null, winner: null };

  for (const event of game.events) {
    if (event.type === 'switchPlayer') {
      turn = otherSide(turn);
      continue;
    }

    const visit = event;
    // the player who throws first starts the leg
    if (current.visits.length === 0) current.starter = turn;
    const rest = remaining[turn];
    const checkout = visit.isRest || rest - visit.score === 0;

    if (checkout) {
      current.visits.push({
        side: turn,
        points: rest,
        usedDarts: visit.usedDarts,
        bust: false,
        checkout: true,
        remaining: 0,
      });
      current.winner = turn;
      current.outcome = LegOutcome.create({
        legNumber: current.legNumber,
        winnerId: toParticipantId(game.participants[turn].participantId),
        checkoutScore: rest,
        usedDarts: current.visits
          .filter((v) => v.side === turn)
          .reduce((sum, v) => sum + v.usedDarts, 0),
      });
      legs.push(current);

      turn = otherSide(current.starter);
      remaining = [rules.startScore, rules.startScore];
      current = {
        legNumber: legs.length + 1,
        starter: turn,
        visits: [],
        outcome: null,
        winner: null,
      };
      continue;
    }

    const newRest = rest - visit.score;
    const bust = newRest < 0 || (newRest === 1 && rules.outMode !== 'S');
    current.visits.push({
      side: turn,
      points: bust ? 0 : visit.score,
      usedDarts: visit.usedDarts,
      bust,
      checkout: false,
      remaining: bust ? rest : newRest,
    });
    if (!bust) remaining[turn] = newRest;
    turn = otherSide(turn);
  }

  if (current.visits.length > 0) legs.push(current);
  return legs;
}

function countVisitClass(t: StatisticsTotals, points: number): void {
  if (points === 180) t.scores180 += 1;
  else if (points >= 140) t.scores140To179 += 1;
  else if (points >= 100) t.scores100To139 += 1;
  else if (points >= 80) t.scores80To99 += 1;
  else if (points >= 60) t.scores60To79 += 1;
  else if (points >= 40) t.scores40To59 += 1;
  else if (points >= 20) t.scores20To39 += 1;
  else t.scoresBelow20 += 1;
}

// calculate stats of a leg based on player A or B
export function calculateLegStatistics(leg: LegData): [StatisticsTotals, StatisticsTotals] {
  const totals: [StatisticsTotals, StatisticsTotals] = [emptyTotals(), emptyTotals()];
  const visitCount: [number, number] = [0, 0];

  for (const visit of leg.visits) {
    const t = totals[visit.side];
    const index = visitCount[visit.side]++;

    t.visits += 1;
    t.dartsThrown += visit.usedDarts;
    t.pointsScored += visit.points;

    if (index < TRACKED_VISITS) {
      t.pointsByVisit[index] += visit.points;
      t.dartsByVisit[index] += visit.usedDarts;
    }

    countVisitClass(t, visit.points);
    if (visit.bust) t.busts += 1;

    t.highestVisit = Math.max(t.highestVisit, visit.points);
    if (visit.points >= 170) t.visits170Plus += 1;

    if (visit.checkout) {
      t.highestCheckout = Math.max(t.highestCheckout, visit.points);
      if (visit.points >= 100) t.checkouts100Plus += 1;
    }
  }

  if (leg.winner !== null && leg.outcome !== null) {
    totals[0].legsPlayed = 1;
    totals[1].legsPlayed = 1;
    const winner = totals[leg.winner];
    winner.legsWon = 1;
    winner.dartsInWonLegs = leg.outcome.usedDarts;
    winner.bestLegDarts = leg.outcome.usedDarts;
    // Leg avg >= 83,5  <=>  points of a dart * 3 >= 83,5 * Darts
    if (winner.pointsScored * 3 >= SHORT_GAME_MIN_AVERAGE * leg.outcome.usedDarts) {
      winner.shortGames = 1;
    }
  }

  return totals;
}