// raw data from Tournament-Worker

export interface RawTournamentMatch {
  matchId: string;
}

export interface RawTournament {
  tournamentId: string;
  name: string;
  participants: Array<{
    participantId: string;
    playerId: string | null;
    playerName: string;
    standing?: number | null;
    withdrawn?: boolean;
  }>;
  rounds?: Array<{ matches: RawTournamentMatch[] }>;
  groups?: Array<{ matches: RawTournamentMatch[] }>;
}

// prepared data

export interface TournamentParticipantData {
  participantId: string;
  playerId: string | null;
  playerName: string;
  standing: number | null;
  withdrawn: boolean;
}

export interface TournamentData {
  tournamentId: string;
  name: string;
  participants: TournamentParticipantData[];
  // all mattchIds from tournament withot duplicates 
  matchIds: string[];
}