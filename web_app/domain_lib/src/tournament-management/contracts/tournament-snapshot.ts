import type { TournamentMatchStatus } from '../value-objects/tournament-match-status.js';
import type { TournamentStatus } from '../value-objects/tournament-status.js';
import type { TournamentFormat } from '../value-objects/tournament-format.js';

export interface TournamentAddressSnapshot {
  zipCode: string;
  street: string;
  houseNumber: string;
  city: string;
}

export interface TournamentSettingsSnapshot {
  format: TournamentFormat;
  advancingCount: number;
  groupSize: number;
  // legsToWin/setsToWin from MatchConfig.gameMode
  groupGameMode: string;
  koGameMode: string;
  useReferee: boolean;
  groupReturnRound: boolean;
}

export interface MatchSnapshot {
  matchId: string;
  participantA: string;
  participantB: string;
  gameMode: string;
  status: TournamentMatchStatus;
  boardId: string | null;
  result: { winner: string; result: string } | null;
  referee: string | null;
}

export interface GroupSnapshot {
  groupNumber: number;
  participantIds: string[];
  matches: MatchSnapshot[];
}

export interface RoundSnapshot {
  roundNumber: number;
  matches: MatchSnapshot[];
  byes: string[];
}

export interface ParticipantSnapshot {
  participantId: string;
  playerId: string | null;
  playerName: string;
  standing: number | null;
  withdrawn: boolean;
}

// JSON serializable 
export interface TournamentSnapshot {
  tournamentId: string;
  host: string;
  name: string;
  status: TournamentStatus;
  address: TournamentAddressSnapshot | null;
  scheduledStart: string | null;
  settings: TournamentSettingsSnapshot;
  maxParticipants: number;
  boards: BoardSnapshot[];
  participants: ParticipantSnapshot[];
  rounds: RoundSnapshot[];
  groups: GroupSnapshot[];
}

export interface BoardSnapshot {
  boardId: string;
  number: number;
  accepted: boolean;
  waitingReferee: string | null;
}