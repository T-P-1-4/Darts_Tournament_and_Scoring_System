import {
  MatchId,
  ParticipantId,
  BoardId,
  TournamentId
} from "../../shared/index.js";

import { Participant } from "../entities/participant.js";
import { MatchConfig } from "../../shared/value-objects/match-config.js";
import { MatchStatus } from "../value-objects/match-status.js";
import { MatchResult } from "../../shared/value-objects/match-result.js";
import { LegOutcome } from "../../shared/value-objects/leg-outcome.js";

import type { LegOutcomeData } from "../contracts/leg-outcome-data.js";
// Import of domain Events
import type { MatchStarted } from "../events/match-started.ts";
import type { MatchFinished } from "../events/match-finished.ts";
//import type { ChallengeAccepted } from "../events/challenge-accepted.js";

export type MatchDomainEvent = MatchStarted | MatchFinished;


export class Match {
  private readonly domainEvents: MatchDomainEvent[] = [];

  private status: MatchStatus = MatchStatus.LOBBY;
  private config: MatchConfig;
  private readonly boardIds: BoardId[] = [];
  private readonly legOutcomes: LegOutcome[] = [];
  private result: MatchResult | null = null;

  private constructor(
    public readonly matchId: MatchId,
    public readonly tournamentId: TournamentId | null,
    config: MatchConfig,
    public readonly participantA: Participant,
    public readonly participantB: Participant,
    public readonly referee: Participant | null
  ) {
    this.config = config;
  }

  pullDomainEvents(): MatchDomainEvent[] {
    const events = [...this.domainEvents];
    this.domainEvents.length = 0;
    return events;
  }

  private record(event: MatchDomainEvent): void {
    this.domainEvents.push(event);
  }

  /**
   * create a new Match
   *
   * MatchId will created seperatly not within this aggregate
   */
  static create(params: {
    matchId: MatchId;
    tournamentId?: TournamentId | null;
    config: MatchConfig;
    participantA: Participant;
    participantB: Participant;
    referee?: Participant | null;
    boardIds?: readonly BoardId[];
  }): Match {
    Match.ensureDifferentParticipants(
      params.participantA,
      params.participantB
    );

    const match = new Match(
      params.matchId,
      params.tournamentId ?? null,
      params.config,
      params.participantA,
      params.participantB,
      params.referee ?? null
    );

    for (const boardId of params.boardIds ?? []) {
      match.addBoard(boardId);
    }

    return match;
  }

  // Getter

  get _status(): MatchStatus {
    return this.status;
  }

  get _config(): MatchConfig {
    return this.config;
  }

  get _boardIds(): readonly BoardId[] {
    return [...this.boardIds];
  }

  get _legOutcomes(): readonly LegOutcome[] {
    return [...this.legOutcomes];
  }

  get _result(): MatchResult | null {
    return this.result;
  }

  get _isFinished(): boolean {
    return this.status === MatchStatus.FINISHED;
  }

  // Config

  /**
   * Only Change Config while Game in building (LOBBY status)
   */
  setConfig(config: MatchConfig): void {
    this.ensureLobby();

    this.config = config;
  }

  // Board

  /**
   * add a board while LOBBY status
   */
  addBoard(boardId: BoardId): void {
    this.ensureLobby();

    if (this.boardIds.includes(boardId)) {
      return;
    }

    this.boardIds.push(boardId);
  }

  /**
   * remove a board while Status is LOBBY
   */
  removeBoard(boardId: BoardId): void {
    this.ensureLobby();

    const index = this.boardIds.indexOf(boardId);

    if (index === -1) {
      return;
    }

    this.boardIds.splice(index, 1);
  }

  // Match lifecycle

  /**
   * start the match
   */
  start(): void {
    this.ensureLobby();
    this.status = MatchStatus.RUNNING;

    this.record({
      type: "MatchStarted",
      occurredAt: new Date(),
      matchId: this.matchId,
    });
  }


  // Leg results

  /**
   * result of an ended Leg
   * create own value object out of Data from Leg Context
   */
  recordLegOutcome(data: LegOutcomeData): void {
    this.ensureRunning();

    this.ensureValidWinner(data.winnerId);

    this.ensureLegNotRecorded(data.legNumber);

    const outcome = LegOutcome.create({
      legNumber: data.legNumber,
      winnerId: data.winnerId,
      checkoutScore: data.checkoutScore,
      usedDarts: data.usedDarts
    });

    this.legOutcomes.push(outcome);

    this.updateResult();
  }

  // Result calculation

  private updateResult(): void {
    if (this.config.setsToWin > 1) {
      // interprete as Match with Sets and Legs
      const setWinsA = this.countSetWins(
        this.participantA.participantId
      );

      const setWinsB = this.countSetWins(
        this.participantB.participantId
      );

      const legWinsA = this.countTotalLegWins(
        this.participantA.participantId
      );

      const legWinsB = this.countTotalLegWins(
        this.participantB.participantId
      );

      const setsToWin = this.config.setsToWin;

      if (setWinsA >= setsToWin) {
        this.finish(
          this.participantA.participantId,
          legWinsA,
          legWinsB,
          setWinsA,
          setWinsB
        );

        return;
      }

      if (setWinsB >= setsToWin) {
        if (setWinsB >= setsToWin) {
          this.finish(
            this.participantB.participantId,
            legWinsA,
            legWinsB,
            setWinsA,
            setWinsB
          );
        }
      }
    } else {
      const winsA = this.countTotalLegWins(
        this.participantA.participantId
      );

      const winsB = this.countTotalLegWins(
        this.participantB.participantId
      );

      const legsToWin = this.config.legsToWin;

      if (winsA >= legsToWin) {
        this.finish(
          this.participantA.participantId,
          winsA,
          winsB
        );

        return;
      }

      if (winsB >= legsToWin) {
        this.finish(
          this.participantB.participantId,
          winsA,
          winsB
        );
      }
    }
  }

  private countTotalLegWins(
    participantId: ParticipantId
  ): number {
    return this.legOutcomes.filter(
      outcome => outcome.winnerId === participantId
    ).length;
  }

  private countLegWins(
    participantId: ParticipantId
  ): number {
    let legCount = 0;
    let enemyLegCount = 0;
    const legsToWin = this.config.legsToWin;

    for (const outcome of this.legOutcomes) {
      if (outcome.winnerId === participantId) {
        legCount++;
      } else {
        enemyLegCount++;
      }

      if (
        legCount === legsToWin ||
        enemyLegCount === legsToWin
      ) {
        legCount = 0;
        enemyLegCount = 0;
      }
    }

    return legCount;
  }

  private countSetWins(
    participantId: ParticipantId
  ): number {
    var count = 0;
    var legCount = 0;
    var enemyLegCount = 0;
    var legsForSetWin = this.config.legsToWin;
    this.legOutcomes.forEach(outcome => {
      outcome.winnerId === participantId ? legCount++ : enemyLegCount++;
      if (legsForSetWin == legCount) {
        count++;
        legCount = 0;
        enemyLegCount = 0;
      }
      else if (legsForSetWin == enemyLegCount) {
        legCount = 0;
        enemyLegCount = 0;
      }
    });

    return count;
  }

  private finish(
    winnerId: ParticipantId,
    legWinsA: number,
    legWinsB: number,
    setWinsA?: number | null,
    setWinsB?: number | null
  ): void {
    this.status = MatchStatus.FINISHED;

    const useSets = this.config.setsToWin > 1 && setWinsA != null && setWinsB != null;
    const result = useSets
      ? `${setWinsA}:${setWinsB}-(${legWinsA}:${legWinsB})`
      : `${legWinsA}:${legWinsB}`;

    this.result = MatchResult.create({ winner: winnerId, result });

    this.record({
      type: "MatchFinished",
      occurredAt: new Date(),
      matchId: this.matchId,
      winnerId,
      result,
    });
  }

  // Invariants

  private ensureLobby(): void {
    if (this.status !== MatchStatus.LOBBY) {
      throw new Error(
        "This action can only take place on an Match in the making, Status LOBBY"
      );
    }
  }

  private ensureRunning(): void {
    if (this.status !== MatchStatus.RUNNING) {
      throw new Error(
        "This action can only take place while Match is RUNNING"
      );
    }
  }

  private ensureValidWinner(
    winnerId: ParticipantId
  ): void {
    const isParticipant =
      winnerId === this.participantA.participantId ||
      winnerId === this.participantB.participantId;

    if (!isParticipant) {
      throw new Error(
        "The Winner has to be a participant of the match"
      );
    }
  }

  private ensureLegNotRecorded(
    legNumber: number
  ): void {
    const alreadyRecorded = this.legOutcomes.some(
      outcome => outcome.legNumber === legNumber
    );

    if (alreadyRecorded) {
      throw new Error(
        `Leg with number ${legNumber} already exists`
      );
    }
  }

  private static ensureDifferentParticipants(
    participantA: Participant,
    participantB: Participant
  ): void {
    if (
      participantA.participantId ===
      participantB.participantId
    ) {
      throw new Error(
        "A Match needs two different participants"
      );
    }
  }
}