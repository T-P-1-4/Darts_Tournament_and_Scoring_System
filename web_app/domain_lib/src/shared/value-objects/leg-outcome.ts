import type { ParticipantId } from "../index.ts";

export class LegOutcome {
  private constructor(
    public readonly legNumber: number,
    public readonly winnerId: ParticipantId,
    public readonly checkoutScore: number,
    public readonly usedDarts: number
  ) {}

  static create(params: {
    legNumber: number;
    winnerId: ParticipantId;
    checkoutScore: number;
    usedDarts: number;
  }): LegOutcome {
    if (
      !Number.isInteger(params.legNumber) ||
      params.legNumber < 1
    ) {
      throw new Error(
        "Legnumber has to be positive integer."
      );
    }

    if (
      !Number.isInteger(params.checkoutScore) ||
      params.checkoutScore < 1
    ) {
      throw new Error(
        "Checkout must be a positive integer."
      );
    }

    if (
      !Number.isInteger(params.usedDarts) ||
      params.usedDarts < 1
    ) {
      throw new Error(
        "used darts has to be a positive integer value."
      );
    }

    return new LegOutcome(
      params.legNumber,
      params.winnerId,
      params.checkoutScore,
      params.usedDarts
    );
  }
}