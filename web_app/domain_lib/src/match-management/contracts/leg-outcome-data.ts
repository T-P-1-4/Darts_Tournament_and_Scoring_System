import type { ParticipantId } from "../../shared/index.ts";

export interface LegOutcomeData {
  readonly legNumber: number;
  readonly winnerId: ParticipantId;
  readonly checkoutScore: number;
  readonly usedDarts: number;
}