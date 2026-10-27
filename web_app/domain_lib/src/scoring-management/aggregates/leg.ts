import {
  LegId,
  MatchId,
  ParticipantId,
  BoardId,
  MatchConfig
} from '../../shared/index.js';
import { LegStatus } from '../value-objects/leg-status.js';
import { LegOutcome } from '../../shared/value-objects/leg-outcome.js';
import { Visit } from '../entities/visit.js';
import { VisitRecorded } from '../events/visit-recorded.js';
import { LegFinished } from '../events/leg-finished.js';
import { ScoringRuleService } from '../services/scoring-rule-service.js';

export type LegDomainEvent = VisitRecorded | LegFinished;

/**
 * Port to the scoring rules of the Leg context.
 * Implemented in ScoringRuleService.
 */
export interface VisitRules {
  /**
   * Judges a visit total against the rules of the game mode:
   * INVALID  = cannot be scored at all (e.g. 181)
   * BUST     = remaining score would be illegal (below 0, 1 with double out)
   * CHECKOUT = leg is won with this visit
   * OK       = normal visit
   */
  evaluateVisit(
    gameMode: string,
    remainingScore: number,
    score: number
  ): "INVALID" | "BUST" | "CHECKOUT" | "OK";
}

/**
 * represents a leg within a match
 */
export class Leg {
  public readonly legId: LegId;
  public readonly matchId: MatchId;
  public readonly legNumber: number;
  public readonly matchConfig: MatchConfig;
  public startingParticipant: ParticipantId;
  public readonly participantA: ParticipantId;
  public readonly participantB: ParticipantId;
  public readonly boardIdA: BoardId | null;
  public readonly boardIdB: BoardId | null;

  private status: LegStatus;
  private legOutcome: LegOutcome | null = null;
  private visitList: Visit[] = [];
  private readonly events: LegDomainEvent[] = [];
  private readonly startScore: number;
  private readonly rules: VisitRules;

  private constructor(
    matchId: MatchId,
    legNumber: number,
    matchConfig: MatchConfig,
    startingParticipant: ParticipantId,
    participantA: ParticipantId,
    participantB: ParticipantId,
    boardIdA: BoardId | null,
    boardIdB: BoardId | null,
    rules: VisitRules
  ) {
    this.legId = LegId.generate();
    this.matchId = matchId;
    this.legNumber = legNumber;
    this.matchConfig = matchConfig;
    this.startingParticipant = startingParticipant;
    this.participantA = participantA;
    this.participantB = participantB;
    this.boardIdA = boardIdA;
    this.boardIdB = boardIdB;
    this.rules = rules;
    this.status = LegStatus.RUNNING;
    this.startScore = Leg.calcStartScore(matchConfig);
  }

  public static create(params: {
    matchId: MatchId;
    legNumber: number;
    matchConfig: MatchConfig;
    startingParticipant: ParticipantId;
    participantA: ParticipantId;
    participantB: ParticipantId;
    boardIdA?: BoardId | null;
    boardIdB?: BoardId | null;
    rules: VisitRules;
  }): Leg {
    if (!Number.isInteger(params.legNumber) || params.legNumber < 1) {
      throw new Error("Leg number has to be a positive integer.");
    }

    if (
      params.startingParticipant !== params.participantA &&
      params.startingParticipant !== params.participantB
    ) {
      throw new Error("Starting participant has to be a participant of the leg.");
    }

    return new Leg(
      params.matchId,
      params.legNumber,
      params.matchConfig,
      params.startingParticipant,
      params.participantA,
      params.participantB,
      params.boardIdA ?? null,
      params.boardIdB ?? null,
      params.rules
    );
  }

  static calcStartScore(matchConfig: MatchConfig): number {
    return Number(matchConfig.gameMode.split("-")[3]);
  }

  private deleteLastVisit(): void {
    if (this.visitList.length === 0) {
      throw new Error("Cannot delete the last visit: the visit list is empty.");
    }

    this.visitList.pop();
  }

  // Getter

  get _legStatus(): LegStatus {
    return this.status;
  }

  get _outcome(): LegOutcome | null {
    return this.legOutcome;
  }

  get _visits(): readonly Visit[] {
    return [...this.visitList];
  }

  /** participant who has to throw next */
  get _currentParticipant(): ParticipantId {
    const startersTurn = this.visitList.length % 2 === 0;
    return startersTurn
      ? this.startingParticipant
      : this.opponentOf(this.startingParticipant);
  }

  /** remaining score of a participant (start score if no visit yet) */
  remainingFor(participantId: ParticipantId): number {
    this.ensureParticipant(participantId);

    for (let i = this.visitList.length - 1; i >= 0; i--) {
      if (this.visitList[i].participantId === participantId) {
        return this.visitList[i].remainingScore;
      }
    }

    return this.startScore;
  }

  activePlayer(): ParticipantId {

    if (this.visitList.length % 2 === 0) { // starting person is active
      return this.startingParticipant;

    } else if (this.visitList.length % 2 === 1) { // starting person is not active
      if (this.startingParticipant === this.participantA) {
        return this.participantB;
      } else {
        return this.participantA;
      }

    } else {
      throw new Error("Cannot determin wich Participant has started the Leg");
    }
  }

  changeStartingParticipant(): void {
    if (this.startingParticipant === this.participantA) {
      this.startingParticipant = this.participantB;
    } else {
      this.startingParticipant = this.participantA;
    }
  }

  // Visits

  /**
   * record the visit of the participant who is on turn
   *
   * @param score  total of the visit (0 = no score)
   * @param dartsUsed  darts thrown in this visit; only relevant for the checkout visit
   */
  recordVisit(input: { score: number; dartsUsed?: number; isRest?: boolean }): void {
    this.ensureRunning();

    var score = input.score;
    const dartsUsed = input.dartsUsed ?? 3;
    const isRest = input.isRest ?? false;

    if (!isRest && (!Number.isInteger(score) || score < 0 || score > 180)) {
      throw new Error("Visit score has to be an integer between 0 and 180.");
    }

    if (!Number.isInteger(dartsUsed) || dartsUsed < 1 || dartsUsed > 3) {
      throw new Error("Darts used has to be an integer between 1 and 3.");
    }

    const participantId = this._currentParticipant;
    const remainingBefore = this.remainingFor(participantId);

    const remainingAfterCalculated =
      ScoringRuleService.calculateRemainingScore(
        this.matchConfig,
        score,
        remainingBefore,
        dartsUsed,
        isRest
      );

    if (remainingAfterCalculated === null) {
      throw new Error(
        `Score ${score} is not allowed with ${remainingBefore} remaining.`
      );
    }

    const checkout = remainingAfterCalculated === 0;
    const bust = false;
    const remainingAfter = remainingAfterCalculated;

    if (isRest){
      score = remainingBefore- score;
    }
    // visitNumber = round of the participant 
    const visit = Visit.create({
      visitNumber: Math.floor(this.visitList.length / 2) + 1,
      participantId,
      score: score,
      remainingScore: remainingAfter,
      bust
    });

    this.visitList.push(visit);

    this.events.push({
      type: "VisitRecorded",
      occurredAt: new Date(),
      legId: this.legId,
      participantId,
      visitNumber: visit.visitNumber,
      score,
      remainingScore: remainingAfter,
      bust
    });

    if (checkout) {
      this.finish(participantId, score, dartsUsed);
    }
  }

  // Domain events

  /** hand over the recorded events and clear the internal list */
  pullDomainEvents(): LegDomainEvent[] {
    return this.events.splice(0, this.events.length);
  }

  // Internals

  private finish(winnerId: ParticipantId, checkoutScore: number, dartsOfLastVisit: number): void {
    const earlierVisits = this.visitList.filter(
      v => v.participantId === winnerId
    ).length - 1;

    // earlier visits count 3 darts each, the checkout visit may be shorter
    const usedDarts = earlierVisits * 3 + dartsOfLastVisit;

    this.legOutcome = LegOutcome.create({
      legNumber: this.legNumber,
      winnerId,
      checkoutScore,
      usedDarts
    });

    this.status = LegStatus.FINISHED;

    this.events.push({
      type: "LegFinished",
      occurredAt: new Date(),
      legId: this.legId,
      winnerId,
      legNumber: this.legNumber,
      checkoutScore,
      usedDarts
    });
  }

  private opponentOf(participantId: ParticipantId): ParticipantId {
    return participantId === this.participantA ? this.participantB : this.participantA;
  }

  private ensureRunning(): void {
    if (this.status !== LegStatus.RUNNING) {
      throw new Error("This action can only take place while Leg is RUNNING");
    }
  }

  private ensureParticipant(participantId: ParticipantId): void {
    if (participantId !== this.participantA && participantId !== this.participantB) {
      throw new Error("The participant is not part of this leg");
    }
  }
}