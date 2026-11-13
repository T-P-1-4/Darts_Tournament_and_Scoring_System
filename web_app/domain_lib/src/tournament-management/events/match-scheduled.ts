import type { ParticipantRef } from '../contracts/participant-ref.js';

// The tournament scheduled a Game to a ceirtain board e.g. in order of the games within a group
// the game is played at the tournnaments location on one board
export interface MatchScheduled {
  readonly type: 'MatchScheduled';
  readonly occurredAt: string;
  readonly tournamentId: string;
  readonly matchId: string;
  readonly boardId: string;
  readonly boardNumber: number;
  readonly participantA: ParticipantRef;
  readonly participantB: ParticipantRef;
  readonly referee: ParticipantRef | null;
  readonly gameMode: string;
}