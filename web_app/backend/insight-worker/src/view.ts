import {
  calculateGameStatistics,
  type GameData,
  type GameStatistics,
  type StatisticsReport,
  type TournamentData,
  type TournamentStatistics,
} from "domain-lib";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function jsonError(status: number, error: string, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export const notFound = () => jsonError(404, "Not found.");

const round2 = (value: number) => Math.round(value * 100) / 100;

// row of a gamelist, each participant with avg and result
function matchSummary(game: GameData, stats: GameStatistics) {
  return {
    matchId: game.matchId,
    tournamentId: game.tournamentId,
    playedAt: game.playedAt,
    gameMode: game.gameMode,
    result: stats.result, // { winner: participantId, result: "2:1" } or null
    participants: stats.participants.map((p) => ({
      participantId: p.participantId,
      playerId: p.playerId,
      displayName: p.displayName,
      average: p.report.summary.average,
      sets: p.report.totals.setsWon,
      legs: p.report.totals.legsWon,
      summary: p.report.summary, // with 3DA-18DA for Chart in Dashboard
    })),
  };
}

// game list
export function matchListView(games: GameData[]) {
  return [...games]
    .sort((a, b) => b.playedAt - a.playedAt)
    .map((game) => matchSummary(game, calculateGameStatistics(game)));
}

// all stats of boath participants per one game
export function matchDetailView(game: GameData) {
  const stats = calculateGameStatistics(game);
  return {
    matchId: game.matchId,
    tournamentId: game.tournamentId,
    playedAt: game.playedAt,
    gameMode: game.gameMode,
    result: stats.result,
    legOutcomes: stats.legOutcomes,
    legs: stats.legs,
    participants: stats.participants,
  };
}

export function highlightsView(stats: TournamentStatistics) {
  return {
    tournamentId: stats.tournamentId,
    participants: stats.participants.map((p) => ({
      participantId: p.participantId,
      playerName: p.displayName,
      ...p.report.highlights, // shortGames, visits170Plus, checkouts100Plus
    })),
  };
}

// whole tournament avg
export function averageView(stats: TournamentStatistics) {
  const rated = stats.participants.filter((p) => p.report.totals.dartsThrown > 0);
  const sum = rated.reduce((total, p) => total + p.report.summary.average, 0);
  return {
    tournamentId: stats.tournamentId,
    average: rated.length === 0 ? 0 : round2(sum / rated.length),
    participantsCounted: rated.length,
  };
}

export function matchWinRateView(report: StatisticsReport) {
  return {
    played: report.totals.matchesPlayed,
    won: report.totals.matchesWon,
    rate: report.summary.matchWinRate,
  };
}

export function legWinRateView(report: StatisticsReport) {
  return {
    played: report.totals.legsPlayed,
    won: report.totals.legsWon,
    rate: report.summary.legWinRate,
  };
}

// Data Export
export function exportView(playerId: string, games: GameData[], hostedTournaments: TournamentData[]) {
  return { exportedAt: new Date().toISOString(), playerId, games, hostedTournaments };
}