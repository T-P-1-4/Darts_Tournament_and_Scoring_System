import type { ChallengeId } from "../../shared/ids/challenge-id.ts";
import type { MatchId } from "../../shared/ids/match-id.ts";

export interface ChallengeAccepted {
  readonly type: "ChallengeAccepted";
  readonly occurredAt: Date;
  readonly challengeId: ChallengeId;
  readonly matchId: MatchId;
}