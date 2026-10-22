import type { MatchId } from "../../shared/ids/match-id.ts";
import type { ParticipantId } from "../../shared/ids/participant-id.ts";

export interface MatchFinished {
  readonly type: "MatchFinished";
  readonly occurredAt: Date;
  readonly matchId: MatchId;
  readonly winnerId: ParticipantId;
  readonly result: string;
}