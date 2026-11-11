import type { ParticipantRef } from '../contracts/participant-ref.js';

export interface TournamentStarted {
  readonly type: 'TournamentStarted';
  readonly occurredAt: string;
  readonly tournamentId: string;
  readonly hostId: string;
  readonly name: string;
  readonly participants: ParticipantRef[];
}