// used in Tournement- and Match-Management
import type { ParticipantId } from "../ids/participant-id.ts";

export class MatchResult {
  private constructor(
    public readonly winner: ParticipantId,
    public readonly result: string
  ) {}

  static create(params: {
    winner: ParticipantId;
    result: string;
  }): MatchResult {
    const result = params.result.trim();

    if (result.length === 0) {
      throw new Error(
        "MatchResulkt canot be empty."
      );
    }

    return new MatchResult(
      params.winner,
      result
    );
  }

  equals(other: MatchResult): boolean {
    return (
      this.winner === other.winner &&
      this.result === other.result
    );
  }
}