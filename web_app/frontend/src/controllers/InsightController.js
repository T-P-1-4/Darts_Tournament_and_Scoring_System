import { reactive } from 'vue';
import { calculateGameStatistics, prepareGame } from 'domain-lib';

/**
 * Get Data via Insight worker (frontend proxy) ans polish to ussage in view
 *  Dashboard (Chart, game history, tournaments)
 *  Tabels of tournament like stats and highlights
 *
 * payload:
 *   loadDashboard(playerId) -> { stats, matches, tournaments } or null
 *     stats       { avg, avg_9D, avg_12D, avg_15D, avg_18D }  (up to 20 values, sorted by datetime)
 *     matches     [{ matchId, p1: { name, sets, legs, avg }, p2: { ... } }]  (p1 = loggedin player)
 *     tournaments [{ tournamentId, name, timestamp, location: { street, houseNumber, plz, city } }]
 *   loadTournament(id) -> { highlights, statistics, matchAverages }
 *     highlights  [{ number, participantId, name, shortGames, highScores, highFinishes }]
 *     statistics  [{ participantId, name, average, games, wins, losses, oneEighties, scores140Plus,
 *                    scores100Plus, scores80Plus, scores60Plus, scores40Plus, scores20Plus, scoresUnder20,
 *                    average3, average6, average9, average12, average15, average18, bestLeg }]
 *     matchAverages { [matchId]: { [participantId]: average } } (only games played in backend)
 *   mergeTournamentInsight(model, insight) -> merge data model to TournamentView datastructure
 *   prepareLocalMatch(setup, commands) -> same model for local games direct from data of GameController
 *   loadTournamentAverage(id) -> number or null
 *   loadMatch(matchId, retries?) -> model for match  popup 
 *     { matchId, tournamentId, playedAt, modeLabel,
 *       header:   [{ participantId, name, score, winner }],
 *       sections: [{ title, columns, rows }]   Scoring, Averages, Darts/Leg, Averages/Leg, Checkouts/Leg
 *       legs:     [{ legNumber, players: [{ name, winner }], columns, rows }] }
 *   loadTournamentAverage(id) -> number oder null
 *   loadWinRates(tournamentId?) -> { matches: { played, won, rate }, legs: { ... } } or null
 *   downloadExport() -> true/false (start download json file)
 */
const BASE_URL = '/api/insight';

const CHART_GAMES = 20; // games for chart
const LAST_MATCHES = 20; // games in history list

const state = reactive({ error: '' });

async function request(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? `Request failed (${response.status})`);
  }
  return response;
}

const get = async (path) => (await request(path)).json();

async function run(action, fallback) {
  state.error = '';
  try {
    return await action();
  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Request failed';
    return fallback;
  }
}

const emptyStats = () => ({ avg: [], avg_9D: [], avg_12D: [], avg_15D: [], avg_18D: [] });

// loggedin player is p1, other p2
function toDashboardMatch(match, playerId) {
  const mine = match.participants.findIndex((p) => p.playerId === playerId);
  if (mine < 0) return null;
  const view = (p) => ({ name: p.displayName, sets: p.sets, legs: p.legs, avg: p.average });
  return { matchId: match.matchId, p1: view(match.participants[mine]), p2: view(match.participants[1 - mine]) };
}

function toDashboardStats(matches, playerId) {
  const stats = emptyStats();
  const recent = matches.slice(0, CHART_GAMES).reverse(); // Liste kommt neueste zuerst
  for (const match of recent) {
    const me = match.participants.find((p) => p.playerId === playerId);
    if (!me) continue;
    stats.avg.push(me.summary.average);
    stats.avg_9D.push(me.summary.da9);
    stats.avg_12D.push(me.summary.da12);
    stats.avg_15D.push(me.summary.da15);
    stats.avg_18D.push(me.summary.da18);
  }
  return stats;
}

const toDashboardTournament = (t) => ({
  tournamentId: t.tournamentId,
  name: t.name,
  timestamp: t.scheduledStart ?? '',
  location: {
    street: t.address?.street ?? '',
    houseNumber: t.address?.houseNumber ?? '',
    plz: t.address?.zipCode ?? '',
    city: t.address?.city ?? '',
  },
});

function toStatisticsRow({ participantId, displayName, report }) {
  const { totals, summary } = report;
  return {
    participantId,
    name: displayName,
    average: summary.average,
    games: totals.matchesPlayed,
    wins: totals.matchesWon,
    losses: totals.matchesPlayed - totals.matchesWon,
    oneEighties: totals.scores180,
    scores140Plus: totals.scores140To179,
    scores100Plus: totals.scores100To139,
    scores80Plus: totals.scores80To99,
    scores60Plus: totals.scores60To79,
    scores40Plus: totals.scores40To59,
    scores20Plus: totals.scores20To39,
    scoresUnder20: totals.scoresBelow20,
    average3: summary.da3,
    average6: summary.da6,
    average9: summary.da9,
    average12: summary.da12,
    average15: summary.da15,
    average18: summary.da18,
    bestLeg: summary.bestLeg, 
  };
}

// Merge data to model of TournamentView datastructure
const STATISTIC_KEYS = [
  'average', 'oneEighties', 'scores140Plus', 'scores100Plus', 'scores80Plus', 'scores60Plus',
  'scores40Plus', 'scores20Plus', 'scoresUnder20', 'average3', 'average6', 'average9',
  'average12', 'average15', 'average18', 'bestLeg',
];
const HIGHLIGHT_KEYS = ['shortGames', 'highScores', 'highFinishes'];

// get stats data for each participantId
function overlayRows(rows, insightRows, keys) {
  const byParticipant = new Map(insightRows.map((row) => [row.participantId, row]));
  return rows.map((row) => {
    const insightRow = byParticipant.get(row.participantId);
    if (!insightRow) return row;
    const stats = Object.fromEntries(keys.map((key) => [key, insightRow[key]]));
    if ('bestLeg' in stats && stats.bestLeg === null) stats.bestLeg = '-'; // no leg won 
    return { ...row, ...stats };
  });
}

// merge avg of games in greoup and ko stage
// games set from host keep their data
function overlayMatchAverages(results, matchAverages) {
  const fill = (match) => {
    const averages = matchAverages[match.matchId];
    if (!averages) return match;
    return {
      ...match,
      avgA: averages[match.participantIdA] ?? match.avgA,
      avgB: averages[match.participantIdB] ?? match.avgB,
    };
  };
  return {
    groupStage: Object.fromEntries(
      Object.entries(results.groupStage).map(([name, group]) => [name, { ...group, matches: group.matches.map(fill) }]),
    ),
    KOStage: Object.fromEntries(
      Object.entries(results.KOStage).map(([round, matches]) => [round, matches.map(fill)]),
    ),
  };
}

// merge together
export function mergeTournamentInsight(model, insight) {
  if (!model || !insight) return model;
  return {
    ...model,
    highlights: overlayRows(model.highlights, insight.highlights, HIGHLIGHT_KEYS),
    statistics: overlayRows(model.statistics, insight.statistics, STATISTIC_KEYS),
    tournamentResults: overlayMatchAverages(model.tournamentResults, insight.matchAverages),
  };
}

// Match Popup data

const BLANK = ' '; 

const SCORING_COLUMNS = [
  { key: 'name', label: '' },
  { key: 'oneEighties', label: '180' },
  { key: 'scores140Plus', label: '140+' },
  { key: 'scores100Plus', label: '100+' },
  { key: 'scores80Plus', label: '80+' },
  { key: 'scores60Plus', label: '60+' },
  { key: 'scores40Plus', label: '40+' },
  { key: 'scores20Plus', label: '20+' },
  { key: 'scoresUnder20', label: '20-' },
];

const AVERAGE_COLUMNS = [
  { key: 'name', label: '' },
  { key: 'average', label: 'Avg' },
  { key: 'average3', label: '3DA' },
  { key: 'average6', label: '6DA' },
  { key: 'average9', label: '9DA' },
  { key: 'average12', label: '12DA' },
  { key: 'average15', label: '15DA' },
  { key: 'average18', label: '18DA' },
];

const LEG_COLUMNS = [
  { key: 'pointsA', label: 'Points' },
  { key: 'scoreA', label: 'Score' },
  { key: 'darts', label: '' },
  { key: 'pointsB', label: 'Points' },
  { key: 'scoreB', label: 'Score' },
];

const formatAverage = (value) => `Ø ${value.toFixed(2)}`;

// 'BO5 Sets-BO3 Legs-SIDO-501'
function parseGameMode(gameMode) {
  const found = /^BO(\d+) Sets-BO(\d+) Legs-[A-Z]{2}[A-Z]{2}-(\d+)$/.exec(gameMode);
  if (!found) throw new Error(`Unknown game mode: ${gameMode}`);
  return { sets: Number(found[1]), legs: Number(found[2]), startScore: Number(found[3]) };
}

// a leg each row a visit
function toLegBlock(leg, players, startScore) {
  const [a, b] = leg.participants;
  const darts = (visits, index) => visits.slice(0, index + 1).reduce((sum, visit) => sum + visit.usedDarts, 0);

  const rows = [{ pointsA: BLANK, scoreA: startScore, darts: BLANK, pointsB: BLANK, scoreB: startScore }];
  for (let i = 0; i < Math.max(a.visits.length, b.visits.length); i++) {
    const visitA = a.visits[i];
    const visitB = b.visits[i];
    rows.push({
      pointsA: visitA ? visitA.score : BLANK,
      scoreA: visitA ? visitA.remaining : BLANK,
      darts: Math.max(darts(a.visits, i), darts(b.visits, i)),
      pointsB: visitB ? visitB.score : BLANK,
      scoreB: visitB ? visitB.remaining : BLANK,
    });
  }

  return {
    legNumber: leg.legNumber,
    players: players.map((player, index) => ({
      name: player.displayName,
      winner: leg.winnerParticipantId === leg.participants[index].participantId,
    })),
    columns: LEG_COLUMNS,
    rows,
  };
}

function toMatchModel(api) {
  const mode = parseGameMode(api.gameMode);
  const players = api.participants; // [A, B]
  const winnerId = api.result?.winner ?? null;
  const showSets = mode.sets > 1;

  const perPlayer = (build) => players.map((p) => ({ name: p.displayName, ...build(p.report) }));
  const sections = [
    {
      title: 'Scoring',
      columns: SCORING_COLUMNS,
      rows: perPlayer(({ totals }) => ({
        oneEighties: totals.scores180,
        scores140Plus: totals.scores140To179,
        scores100Plus: totals.scores100To139,
        scores80Plus: totals.scores80To99,
        scores60Plus: totals.scores60To79,
        scores40Plus: totals.scores40To59,
        scores20Plus: totals.scores20To39,
        scoresUnder20: totals.scoresBelow20,
      })),
    },
    {
      title: 'Averages',
      columns: AVERAGE_COLUMNS,
      rows: perPlayer(({ summary }) => ({
        average: formatAverage(summary.average),
        average3: formatAverage(summary.da3),
        average6: formatAverage(summary.da6),
        average9: formatAverage(summary.da9),
        average12: formatAverage(summary.da12),
        average15: formatAverage(summary.da15),
        average18: formatAverage(summary.da18),
      })),
    },
  ];

  // each leg get a table
  if (api.legs.length > 0) {
    const columns = [{ key: 'name', label: 'Leg' }, ...api.legs.map((leg) => ({ key: `leg${leg.legNumber}`, label: String(leg.legNumber) }))];
    const perLeg = (cell) =>
      players.map((p, index) => ({
        name: p.displayName,
        ...Object.fromEntries(api.legs.map((leg) => [`leg${leg.legNumber}`, cell(leg, leg.participants[index])])),
      }));

    sections.push(
      {
        title: 'Darts/Leg',
        columns,
        rows: perLeg((leg, side) =>
          leg.winnerParticipantId === null || leg.winnerParticipantId === side.participantId
            ? String(side.darts)
            : `(${side.darts})`,
        ),
      },
      { title: 'Averages/Leg', columns, rows: perLeg((leg, side) => formatAverage(side.average)) },
      { title: 'Checkouts/Leg', columns, rows: perLeg((leg, side) => side.checkout) },
    );
  }

  return {
    matchId: api.matchId,
    tournamentId: api.tournamentId,
    playedAt: api.playedAt,
    modeLabel: `${showSets ? `Best of ${mode.sets} Sets, ` : ''}Best of ${mode.legs} Legs`,
    header: players.map((p) => ({
      participantId: p.participantId,
      name: p.displayName,
      score: showSets ? p.report.totals.setsWon : p.report.totals.legsWon,
      winner: p.participantId === winnerId,
    })),
    sections,
    legs: api.legs.map((leg) => toLegBlock(leg, players, mode.startScore)),
  };
}

const matchCache = new Map();

// local games get same workflow than remote, like Match-Details in worker
function localMatchDetail(row) {
  const game = prepareGame(row);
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

async function fetchMatch(matchId, retries) {
  for (let attempt = 0; ; attempt++) {
    try {
      return toMatchModel(await get(`/matches/${encodeURIComponent(matchId)}`));
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500)); 
    }
  }
}

export const InsightController = {
  state,

  // dashboard data
  async loadDashboard(playerId) {
    return run(async () => {
      const [matches, tournaments] = await Promise.all([get('/me/matches'), get('/me/tournaments')]);
      return {
        stats: toDashboardStats(matches, playerId),
        matches: matches
          .map((m) => toDashboardMatch(m, playerId))
          .filter((m) => m !== null)
          .slice(0, LAST_MATCHES),
        tournaments: tournaments.map(toDashboardTournament),
      };
    }, null);
  },

  // Highlights, Statistics and Match-Averages or a Tournament
  async loadTournament(tournamentId) {
    const id = encodeURIComponent(tournamentId);
    return run(
      async () => {
        const [stats, matches] = await Promise.all([
          get(`/tournaments/${id}/stats`),
          get(`/tournaments/${id}/matches`),
        ]);
        const matchAverages = {};
        for (const match of matches) {
          matchAverages[match.matchId] = Object.fromEntries(match.participants.map((p) => [p.participantId, p.average]));
        }
        return {
          highlights: stats.participants.map((p, index) => ({
            number: index + 1,
            participantId: p.participantId,
            name: p.displayName,
            shortGames: p.report.highlights.shortGames,
            highScores: p.report.highlights.visits170Plus, // Aufnahmen ab 170
            highFinishes: p.report.highlights.checkouts100Plus, // Checkouts ab 100
          })),
          statistics: stats.participants.map(toStatisticsRow),
          matchAverages,
        };
      },
      { highlights: [], statistics: [], matchAverages: {} },
    );
  },

  // game Summary for match popup
  prepareLocalMatch(setup, commands) {
    return toMatchModel(
      localMatchDetail({
        matchId: 'local',
        status: 'FINISHED',
        playerAId: setup.participantA.playerId,
        playerBId: setup.participantB.playerId,
        payload: {
          setup: { ...setup, matchId: 'local' },
          commands: commands.map((command, index) => ({ seq: index + 1, command })),
        },
        playedAt: Date.now(),
        tournamentId: null,
        boardNumber: null,
      }),
    );
  },

  async loadMatch(matchId, retries = 0) {
    if (!matchCache.has(matchId)) {
      const pending = fetchMatch(matchId, retries);
      matchCache.set(matchId, pending);
      pending.catch(() => matchCache.delete(matchId)); 
    }
    return run(() => matchCache.get(matchId), null);
  },

  // get tournament avg
  async loadTournamentAverage(tournamentId) {
    return run(async () => {
      const data = await get(`/tournaments/${encodeURIComponent(tournamentId)}/average`);
      return data.average;
    }, null);
  },

  // get match and leg win rates 
  async loadWinRates(tournamentId) {
    const query = tournamentId ? `?tournamentId=${encodeURIComponent(tournamentId)}` : '';
    return run(async () => {
      const [matches, legs] = await Promise.all([
        get(`/me/match-win-rate${query}`),
        get(`/me/leg-win-rate${query}`),
      ]);
      return { matches, legs };
    }, null);
  },

  // Data Export downloads player data in json format
  async downloadExport() {
    return run(async () => {
      const blob = await (await request('/me/export')).blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'darts-export.json';
      link.click();
      URL.revokeObjectURL(url);
      return true;
    }, false);
  },
};