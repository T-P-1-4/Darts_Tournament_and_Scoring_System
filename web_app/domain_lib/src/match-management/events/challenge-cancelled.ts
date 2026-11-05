import type { ChallengeId } from "../../shared/ids/challenge-id.ts";

export interface ChallengeCancelled {
  readonly type: "ChallengeCancelled";
  readonly occurredAt: Date;
  readonly challengeId: ChallengeId;
}