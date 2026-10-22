import type { MatchId } from "../../shared/ids/match-id.ts";

export interface MatchStarted {
  readonly type: "MatchStarted";
  readonly occurredAt: Date;
  readonly matchId: MatchId;
}