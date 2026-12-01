// Contracts
export type { GameData, GameRow, GamePayload } from './contracts/game-data.js';
export type { TournamentData, RawTournament } from './contracts/tournament-data.js';

// preparing
export { prepareGame, prepareGames, prepareTournament } from './services/data-preparation.js';

// Calculation
export {
  calculateGameStatistics,
  type GameStatistics,
  type LegStatistics,
  type LegParticipantStatistics,
  type LegVisitStatistics,
} from './services/game-statistics.js';
export {
  calculateTournamentStatistics,
  calculatePlayerTournamentStatistics,
  calculatePlayerStatistics,
  type TournamentStatistics,
} from './services/aggregate-statistics.js';

// results
export type {
  ParticipantStatistics,
  StatisticsReport,
  StatisticsSummary,
  StatisticsHighlights,
} from './value-objects/statistics-report.js';
export type { StatisticsTotals } from './value-objects/statistics-totals.js';