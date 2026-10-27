import type { LegId } from "../../shared/ids/leg-id.ts";
import type { ParticipantId } from "../../shared/ids/participant-id.ts";

export interface VisitRecorded {
  readonly type: "VisitRecorded";
  readonly occurredAt: Date;
  readonly legId: LegId;
  readonly participantId: ParticipantId;
  readonly visitNumber: number;
  readonly score: number;
  readonly remainingScore: number;
  readonly bust: boolean;
}