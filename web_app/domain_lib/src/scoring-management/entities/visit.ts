import type { ParticipantId } from "../../shared/index.ts";

/**
 * represents a visit within a leg
 */
export class Visit {
  public readonly visitNumber: number;
  public readonly participantId: ParticipantId;
  public readonly score: number;
  public readonly remainingScore: number;
  public readonly bust: boolean;

  private constructor(
    visitNumber: number,
    participantId: ParticipantId,
    score: number,
    remainingScore: number,
    bust: boolean
  ) {
    this.visitNumber = visitNumber;
    this.participantId = participantId;
    this.score = score;
    this.remainingScore = remainingScore;
    this.bust = bust;
  }

  /**
   * create a new visit
   * called by Leg
   */
  public static create(params: {
    visitNumber: number;
    participantId: ParticipantId;
    score: number;
    remainingScore: number;
    bust: boolean;
  }): Visit {
    if (
      !Number.isInteger(params.visitNumber) ||
      params.visitNumber < 1
    ) {
      throw new Error(
        "Score number has to be integer and positive."
      );
    }

    if (
      !Number.isInteger(params.remainingScore) ||
      params.remainingScore < 0
    ) {
      throw new Error(
        "Remaining Score has to be grater or equals zero."
      );
    }

    return new Visit(
      params.visitNumber,
      params.participantId,
      params.score,
      params.remainingScore,
      params.bust
    );
  }
}