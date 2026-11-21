//running match was lost by a withdrawn participant, the game in the match management is cancelled
export interface MatchForfeited {
  readonly type: 'MatchForfeited';
  readonly occurredAt: string;
  readonly tournamentId: string;
  readonly matchId: string;
}