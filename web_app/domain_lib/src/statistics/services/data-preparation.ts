import type { GameData, GamePayload, GameRow } from '../contracts/game-data.js';
import type { RawTournament, TournamentData } from '../contracts/tournament-data.js';

// creates a preprocessed json from a game-worker row entry 
export function prepareGame(row: GameRow): GameData {
  const payload: GamePayload =
    typeof row.payload === 'string' ? (JSON.parse(row.payload) as GamePayload) : row.payload;
  const { setup } = payload;

  const visits = [...payload.commands]
    .sort((a, b) => a.seq - b.seq)
    .filter((entry) => entry.command.type === 'visit')
    .map((entry) => ({
      score: entry.command.score ?? 0,
      usedDarts: entry.command.usedDarts ?? 3,
      isRest: entry.command.isRest ?? false,
    }));

  const toParticipant = (p: GamePayload['setup']['participantA']) => ({
    participantId: p.participantId,
    playerId: p.playerId ?? null,
    displayName: p.displayName,
  });

  return {
    matchId: row.matchId ?? setup.matchId,
    tournamentId: row.tournamentId ?? setup.tournament?.tournamentId ?? null,
    playedAt: row.playedAt,
    gameMode: setup.gameMode,
    participants: [toParticipant(setup.participantA), toParticipant(setup.participantB)],
    visits,
  };
}

// prepares more rows of game-worker database
export function prepareGames(rows: GameRow[]): GameData[] {
  return rows.filter((row) => row.status === 'FINISHED').map(prepareGame);
}

// prepares a tournament with each matchIds of a tournament-worker database entry
export function prepareTournament(raw: string | RawTournament): TournamentData {
  const tournament: RawTournament = typeof raw === 'string' ? JSON.parse(raw) : raw;

  const matchIds = new Set<string>();
  for (const group of tournament.groups ?? []) {
    for (const match of group.matches) matchIds.add(match.matchId);
  }
  for (const round of tournament.rounds ?? []) {
    for (const match of round.matches) matchIds.add(match.matchId);
  }

  return {
    tournamentId: tournament.tournamentId,
    name: tournament.name,
    participants: tournament.participants.map((p) => ({
      participantId: p.participantId,
      playerId: p.playerId ?? null,
      playerName: p.playerName,
      standing: p.standing ?? null,
      withdrawn: p.withdrawn ?? false,
    })),
    matchIds: [...matchIds],
  };
}