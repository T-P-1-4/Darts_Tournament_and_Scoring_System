// raw data from game worker / from local games

export interface GameParticipantPayload {
  participantId: string;
  playerId: string | null;
  displayName: string;
}

export interface GameCommandPayload {
  seq: number;
  command: {
    type: string; 
    score?: number;
    usedDarts?: number;
    isRest?: boolean; 
  };
}

export interface GamePayload {
  setup: {
    matchId: string;
    gameMode: string;
    participantA: GameParticipantPayload;
    participantB: GameParticipantPayload;
    referee?: GameParticipantPayload | null;
    tournament?: { tournamentId: string; boardNumber: number } | null;
  };
  commands: GameCommandPayload[];
}

// row from game db worker 
export interface GameRow {
  matchId: string;
  status: string; // e.g. "FINISHED"
  playerAId: string | null;
  playerBId: string | null;
  payload: string | GamePayload; // JSON or already parsed
  playedAt: number; // epoch ms
  tournamentId: string | null;
  boardNumber: number | null;
}

// prepared data

export interface GameParticipantData {
  participantId: string;
  playerId: string | null;
  displayName: string;
}

export interface VisitData {
  type: 'visit';
  score: number;
  usedDarts: number;
  isRest: boolean;
}

// change player
export interface SwitchPlayerData {
  type: 'switchPlayer';
}

// resolve a mistake
export interface UndoData {
  type: 'undo';
}

export type GameEvent = VisitData | SwitchPlayerData | UndoData;

export interface GameData {
  matchId: string;
  tournamentId: string | null;
  playedAt: number;
  gameMode: string;
  // Index 0 = participantA, Index 1 = participantB 
  participants: [GameParticipantData, GameParticipantData];
  //  Visits and switchPlayer in order (sorted by seq )
  events: GameEvent[];
}