// TournamentController is the interface between the frontend and the tournament-worker (/api/tournaments)
// The data is kept in the worker, the controller only calls the api and maps the answer to the
// structures the tournament components use (tournamentData, tournamentSettings, tournamentResults,
// participants, standings)

const API = '/api/tournaments';

async function request(method, path = '', body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? `Request failed (${response.status})`);
  return data;
}

// mapping: form / components -> worker 

const pad = (value) => String(value).padStart(2, '0');

function splitStreet(street) {
  const found = /^(.*\S)\s+(\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)$/.exec(street.trim());
  return found ? { street: found[1], houseNumber: found[2] } : { street: street.trim(), houseNumber: '-' };
}

const joinStreet = ({ street, houseNumber }) =>
  houseNumber && houseNumber !== '-' ? `${street} ${houseNumber}` : street;

// local date and time of the form -> ISO string
const toStart = (data) =>
  data.tournamentDate
    ? new Date(`${data.tournamentDate}T${pad(data.tournamentHour)}:${pad(data.tournamentMinutes)}`).toISOString()
    : null;

function detailsToRequest(data) {
  const address = data.tournamentAddress;
  return {
    name: data.tournamentName,
    address: {
      zipCode: address.postalCode,
      ...splitStreet(address.street),
      city: address.city,
    },
    scheduledStart: toStart(data),
    maxParticipants: data.tournamentParticipantCount ?? 0,
  };
}

// 'BO1 Sets-BO5 Legs-SIDO-501' <-> { sets, legs, startMode, endMode, startScore }
export function gameModeToConfig(gameMode) {
  const found = /^BO(\d+) Sets-BO(\d+) Legs-([A-Z]{2})([A-Z]{2})-(\d+)$/.exec(gameMode);
  if (!found) throw new Error(`Unknown game mode: ${gameMode}`);
  return {
    sets: Number(found[1]),
    legs: Number(found[2]),
    startMode: found[3],
    endMode: found[4],
    startScore: Number(found[5]),
  };
}

export const configToGameMode = (config) =>
  `BO${config.sets} Sets-BO${config.legs} Legs-${config.startMode}${config.endMode}-${config.startScore}`;

// tournamentSettings (GameMode unit) -> worker
export function settingsToRequest(settings) {
  const group = settings.groupStage.enabled;
  const ko = settings.KOStage.enabled;
  if (!group && !ko) throw new Error('Enable the group stage or the KO stage.');

  return {
    format: group && ko ? 'GROUP_KNOCKOUT' : group ? 'GROUP' : 'KNOCKOUT',
    groupSize: settings.groupStage.groupSize.max,
    groupGameMode: configToGameMode(settings.groupStage.gameConfig),
    groupReturnRound: settings.groupStage.returnMatches,
    advancingCount: settings.groupStage.qualifiedPlayers,
    koGameMode: configToGameMode(settings.KOStage.gameConfig),
    useReferee: settings.referee,
    maxParticipants: settings.maxParticipants,
  };
}

// mapping: worker -> structures of the components

const isDone = (match) => match.status === 'CLOSED';

export function toViewModel(view) {
  // players without account have no playerId, the participantId takes its place
  const idOf = new Map(view.participants.map((p) => [p.participantId, p.playerId ?? p.participantId]));

  const participants = view.participants.map((p, index) => ({
    playerId: idOf.get(p.participantId),
    participantId: p.participantId,
    name: p.playerName,
    number: index + 1,
    registered: p.registered,
    withdrawn: p.withdrawn,
  }));

  // averages come from the insight worker, the view calls the insight Controller
  const toMatch = (m) => ({
    matchId: m.matchId,
    playerIdA: idOf.get(m.a.participantId),
    participantIdA: m.a.participantId,
    avgA: '',
    playerIdB: idOf.get(m.b.participantId),
    participantIdB: m.b.participantId,
    avgB: '',
    result: m.result?.result ?? '',
    done: isDone(m),
    winner: m.result ? idOf.get(m.result.winner) : null,
    status: m.status,
    boardNumber: m.boardNumber,
    referee: m.referee?.playerName ?? null,
  });

  const settings = view.settings;
  const groupConfig = gameModeToConfig(settings.groupGameMode);
  const singleSet = groupConfig.sets === 1; // every match is one set, the winner has the set

  const groupStage = {};
  for (const group of view.groups) {
    groupStage[`group${group.groupNumber}`] = {
      matches: group.matches.map(toMatch),
      standings: group.table.map((e, index) => ({
        playerId: idOf.get(e.participantId),
        participantId: e.participantId,
        name: e.playerName,
        position: index + 1,
        points: e.wins * 3,
        games: e.played,
        wins: e.wins,
        losses: e.played - e.wins,
        setsWon: singleSet ? e.wins : e.setsWon,
        setDifference: singleSet ? e.wins - (e.played - e.wins) : e.setDiff,
        legsWon: e.legsWon,
        legDifference: e.legDiff,
      })),
    };
  }

  // last round = final, before semifinal, quarterfinal, then roundOf16, roundOf32 ...
  const first = view.rounds[0];
  const players = first ? first.matches.length * 2 + first.byes.length : 0;
  let bracket = 2;
  while (bracket < players) bracket *= 2;
  const roundCount = players ? Math.log2(bracket) : 0;
  const KOStage = { quarterfinal: [], semifinal: [], final: [] };
  view.rounds.forEach((round, index) => {
    const fromFinal = roundCount - 1 - index;
    const key = ['final', 'semifinal', 'quarterfinal'][fromFinal] ?? `roundOf${2 ** (fromFinal + 1)}`;
    KOStage[key] = round.matches.map(toMatch);
  });

  // games, wins and losses are known from the matches, the rest comes from the insight worker
  const played = new Map(participants.map((p) => [p.participantId, { games: 0, wins: 0, losses: 0 }]));
  for (const m of [...view.groups.flatMap((g) => g.matches), ...view.rounds.flatMap((r) => r.matches)]) {
    if (!isDone(m)) continue;
    for (const side of [m.a, m.b]) {
      const entry = played.get(side.participantId);
      if (!entry) continue;
      entry.games++;
      if (m.result.winner === side.participantId) entry.wins++;
      else entry.losses++;
    }
  }

  const boards = (view.hostBoards ?? []).map((board) => ({
    boardId: board.boardId,
    number: board.number,
    status: board.accepted
      ? "connected"
      : board.waitingReferee
        ? "waiting"
        : "requested",
  }));

  const highlights = participants.map((p) => ({
    playerId: p.playerId,
    participantId: p.participantId,
    name: p.name,
    number: p.number,
    shortGames: 0,
    highScores: 0,
    highFinishes: 0,
  }));

  const statistics = participants.map((p) => ({
    playerId: p.playerId,
    participantId: p.participantId,
    name: p.name,
    average: 0,
    ...played.get(p.participantId),
    oneEighties: 0,
    scores140Plus: 0,
    scores100Plus: 0,
    scores80Plus: 0,
    scores60Plus: 0,
    scores40Plus: 0,
    scores20Plus: 0,
    scoresUnder20: 0,
    average3: 0,
    average6: 0,
    average9: 0,
    average12: 0,
    average15: 0,
    average18: 0,
    bestLeg: 0,
  }));

  // final places, only when the tournament is finished
  const standings = view.participants
    .filter((p) => p.standing !== null)
    .sort((a, b) => a.standing - b.standing || a.playerName.localeCompare(b.playerName))
    .map((p) => ({
      playerId: idOf.get(p.participantId),
      participantId: p.participantId,
      name: p.playerName,
      number: p.standing,
    }));

  // the same rules as in the domain, what the host can do next
  const groupDone = view.groups.length > 0 && view.groups.every((g) => g.matches.every(isDone));
  const lastRound = view.rounds[view.rounds.length - 1];
  const finalDone =
    !!lastRound && lastRound.matches.every(isDone) && lastRound.byes.length + lastRound.matches.length === 1;

  const address = view.address;
  const start = view.scheduledStart ? new Date(view.scheduledStart) : null;

  return {
    status: view.status,
    tournamentData: {
      tournamentId: view.tournamentId,
      hostId: view.hostId,
      tournamentName: view.name,
      tournamentDate: start
        ? `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
        : '',
      tournamentHour: start ? pad(start.getHours()) : '',
      tournamentMinutes: start ? pad(start.getMinutes()) : '',
      tournamentParticipantCount: view.maxParticipants,
      tournamentAddress: {
        street: address ? joinStreet(address) : '',
        postalCode: address?.zipCode ?? '',
        city: address?.city ?? '',
      },
    },
    tournamentSettings: {
      maxParticipants: view.maxParticipants,
      referee: settings.useReferee,
      groupStage: {
        enabled: settings.format !== 'KNOCKOUT',
        started: view.groups.length > 0,
        groupSize: { min: 2, max: settings.groupSize },
        returnMatches: settings.groupReturnRound,
        qualifiedPlayers: settings.advancingCount,
        gameConfig: groupConfig,
      },
      KOStage: {
        enabled: settings.format !== 'GROUP',
        started: view.rounds.length > 0,
        gameConfig: gameModeToConfig(settings.koGameMode),
      },
    },
    tournamentResults: { groupStage, KOStage },
    participants,
    highlights,
    statistics,
    standings,
    boards: boards, // only for the host
    phases: {
      group: view.groups.length > 0,
      ko: view.rounds.length > 0,
      koPending: settings.format === 'GROUP_KNOCKOUT' && groupDone && view.rounds.length === 0,
      canEnd: view.status === 'RUNNING' && (settings.format === 'GROUP' ? groupDone : finalDone),
    },
  };
}

// api calls

export const TournamentController = {
  // the controller creates the id, the caller redirects to /tournament/<id>
  async createTournament(tournamentData) {
    const tournamentId = crypto.randomUUID();
    await request('POST', '', { tournamentId, ...detailsToRequest(tournamentData) });
    return tournamentId;
  },

  async loadTournament(tournamentId) {
    return toViewModel(await request('GET', `/${tournamentId}`));
  },

  // name, date, address and max participants (Tournament Data)
  updateTournament(tournamentId, tournamentData) {
    return request('PUT', `/${tournamentId}`, detailsToRequest(tournamentData));
  },

  // GameMode unit
  saveSettings(tournamentId, settings) {
    return request('PUT', `/${tournamentId}/settings`, settingsToRequest(settings));
  },

  // no playerName: the logged in player, with playerName: a player without account
  register(tournamentId, playerName) {
    return request('POST', `/${tournamentId}/participants`, playerName ? { playerName } : {});
  },

  // registration: removed, running: all open matches are lost
  removeParticipant(tournamentId, participantId) {
    return request('DELETE', `/${tournamentId}/participants/${participantId}`);
  },

  // host sets the winner of a match (only the tournament is changed)
  setMatchWinner: (tournamentId, matchId, winnerId) =>
    request('PUT', `/${tournamentId}/matches/${matchId}/result`, { winnerId }),

  startTournament: (tournamentId) => request('POST', `/${tournamentId}/start`),
  startKnockoutStage: (tournamentId) => request('POST', `/${tournamentId}/knockout`),
  endTournament: (tournamentId) => request('POST', `/${tournamentId}/end`),
  cancelTournament: (tournamentId) => request('POST', `/${tournamentId}/cancel`),

  // boards: the device creates its own boardId (stored in the browser) and asks with a number
  requestBoard: (tournamentId, boardId, number) => request('POST', `/${tournamentId}/boards`, { boardId, number }),
  getBoard: (tournamentId, boardId) => request('GET', `/${tournamentId}/boards/${boardId}`),
  acceptBoard: (tournamentId, boardId) => request('POST', `/${tournamentId}/boards/${boardId}/accept`),
  changeBoardNumber: (tournamentId, boardId, number) => request('PUT', `/${tournamentId}/boards/${boardId}`, { number }),
  removeBoard: (tournamentId, boardId) => request('DELETE', `/${tournamentId}/boards/${boardId}`),
  resync: (tournamentId) => request('POST', `/${tournamentId}/resync`),
};

export default TournamentController;