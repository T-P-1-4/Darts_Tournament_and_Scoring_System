import type { LegId } from "../../shared/ids/leg-id.ts";
import type { ParticipantId } from "../../shared/ids/participant-id.ts";

export interface LegFinished {
  readonly type: "LegFinished";
  readonly occurredAt: Date;
  readonly legId: LegId;
  readonly winnerId: ParticipantId;
  readonly legNumber: number;
  readonly checkoutScore: number;
  readonly usedDarts: number;
}