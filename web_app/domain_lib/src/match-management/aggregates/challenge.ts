import { PlayerId } from '../../shared/ids/player-id.js';
import { MatchId } from '../../shared/index.js';
import { ChallengeId } from '../../shared/ids/challenge-id.js';
import { ChallengeStatus } from '../value-objects/challenge-status.js';
import { MatchConfig } from '../../shared/value-objects/match-config.js';
import type { ChallengeAccepted } from "../events/challenge-accepted.ts";
import type { ChallengeCancelled } from "../events/challenge-cancelled.ts";

export type ChallengeDomainEvent = ChallengeAccepted | ChallengeCancelled;

/** Plain, JSON-safe representation used by repositories. */
export interface ChallengeSnapshot {
  challengeId: string;
  challengerId: string;
  gameMode: string;
  status: ChallengeStatus;
}

/**
 * Aggregate Root: a public challenge to a game. Anyone with an account can accept it,
 * it can not be declined (only cancelled by the challenger).
 *
 * Local games are modelled as a challenge that the challenger accepts himself,
 * therefore accept() does NOT forbid acceptor === challenger. Online games must
 * reject that in the application service (see accept-challenge flow).
 */
export class Challenge {
  private _domainEvents: ChallengeDomainEvent[] = [];
 
  private constructor(
    private readonly _challengeId: ChallengeId,
    private readonly _challengerId: PlayerId,
    private readonly _config: MatchConfig,
    private _status: ChallengeStatus
  ) {}
 
  static create(params: {
    challengeId: ChallengeId;
    challengerId: PlayerId;
    config: MatchConfig;
  }): Challenge {
    return new Challenge(
      params.challengeId,
      params.challengerId,
      params.config,
      ChallengeStatus.OPEN
    );
  }
 
  /** Rebuilds the aggregate from storage. Records no events. */
  static restore(snapshot: ChallengeSnapshot): Challenge {
    return new Challenge(
      ChallengeId.create(snapshot.challengeId),
      PlayerId.create(snapshot.challengerId),
      MatchConfig.create({ gameMode: snapshot.gameMode }),
      snapshot.status
    );
  }
 
  get challengeId(): ChallengeId {
    return this._challengeId;
  }
 
  get challengerId(): PlayerId {
    return this._challengerId;
  }
 
  get config(): MatchConfig {
    return this._config;
  }
 
  get status(): ChallengeStatus {
    return this._status;
  }
 
  accept(_acceptor: PlayerId): void {
    this.assertOpen();
    this._status = ChallengeStatus.ACCEPTED;
 
    this.record({
      type: "ChallengeAccepted",
      occurredAt: new Date(),
      challengeId: this._challengeId,
      matchId: MatchId.generate()
    });
  }
 
  cancel(requestedBy: PlayerId): void {
    if (requestedBy !== this._challengerId) {
      throw new Error("Only the challenger can cancel a challenge.");
    }
    this.assertOpen();
    this._status = ChallengeStatus.CANCELLED;
 
    this.record({
      type: "ChallengeCancelled",
      occurredAt: new Date(),
      challengeId: this._challengeId
    });
  }
 
  toSnapshot(): ChallengeSnapshot {
    return {
      challengeId: this._challengeId,
      challengerId: this._challengerId,
      gameMode: this._config.gameMode,
      status: this._status
    };
  }
 
  pullDomainEvents(): ChallengeDomainEvent[] {
    const events = this._domainEvents;
    this._domainEvents = [];
    return events;
  }
 
  private assertOpen(): void {
    if (this._status !== ChallengeStatus.OPEN) {
      throw new Error(
        `Challenge ${this._challengeId} is not open (status: ${this._status}).`
      );
    }
  }
 
  private record(event: ChallengeDomainEvent): void {
    this._domainEvents.push(event);
  }
}
