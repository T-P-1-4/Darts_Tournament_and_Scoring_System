import type { GameData } from '../contracts/game-data.js';
import type { TournamentData } from '../contracts/tournament-data.js';
import {
  createReport,
  type ParticipantStatistics,
  type StatisticsReport,
} from '../value-objects/statistics-report.js';
import {
  emptyTotals,
  mergeTotals,
  sumTotals,
  type StatisticsTotals,
} from '../value-objects/statistics-totals.js';
import { calculateGameStatistics } from './game-statistics.js';

export interface TournamentStatistics {
  tournamentId: string;
  name: string;
  // for each participant all stats include highlights
  participants: ParticipantStatistics[];
}

interface ParticipantAccumulator {
  participantId: string;
  playerId: string | null;
  displayName: string;
  totals: StatisticsTotals;
}

// all participants of a tournament aggregated of their games, referenced by participantId
export function calculateTournamentStatistics(
  tournament: TournamentData,
  games: GameData[],
): TournamentStatistics {
  const matchIds = new Set(tournament.matchIds);
  const byParticipant = new Map<string, ParticipantAccumulator>();

  // Empty rows are allowed
  for (const p of tournament.participants) {
    byParticipant.set(p.participantId, {
      participantId: p.participantId,
      playerId: p.playerId,
      displayName: p.playerName,
      totals: emptyTotals(),
    });
  }

  for (const game of games) {
    const belongsToTournament =
      game.tournamentId === tournament.tournamentId || matchIds.has(game.matchId);
    if (!belongsToTournament) continue;

    for (const participant of calculateGameStatistics(game).participants) {
      const entry =
        byParticipant.get(participant.participantId) ??
        ({
          participantId: participant.participantId,
          playerId: participant.playerId,
          displayName: participant.displayName,
          totals: emptyTotals(),
        } satisfies ParticipantAccumulator);
      entry.totals = mergeTotals(entry.totals, participant.report.totals);
      byParticipant.set(participant.participantId, entry);
    }
  }

  return {
    tournamentId: tournament.tournamentId,
    name: tournament.name,
    participants: [...byParticipant.values()].map((entry) => ({
      participantId: entry.participantId,
      playerId: entry.playerId,
      displayName: entry.displayName,
      report: createReport(entry.totals),
    })),
  };
}

// all games of a Player via playerId 
export function calculatePlayerStatistics(playerId: string, games: GameData[]): StatisticsReport {
  return createReport(
    sumTotals(
      games
        .flatMap((game) => calculateGameStatistics(game).participants)
        .filter((participant) => participant.playerId === playerId)
        .map((participant) => participant.report.totals),
    ),
  );
}

// all games of a certain player in a certain tournament
export function calculatePlayerTournamentStatistics(
  playerId: string,
  tournamentId: string,
  games: GameData[],
): StatisticsReport {
  return calculatePlayerStatistics(
    playerId,
    games.filter((game) => game.tournamentId === tournamentId),
  );
}