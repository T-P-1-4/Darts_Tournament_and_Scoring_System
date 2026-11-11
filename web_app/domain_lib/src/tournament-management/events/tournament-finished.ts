export interface TournamentFinished {
  readonly type: 'TournamentFinished';
  readonly occurredAt: string;
  readonly tournamentId: string;
  readonly standings: { participantId: string; standing: number }[];
}