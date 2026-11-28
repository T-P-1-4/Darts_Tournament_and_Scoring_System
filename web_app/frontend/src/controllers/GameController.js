import { ref, shallowRef, computed } from 'vue';
import {
  Match,
  Leg,
  Participant,
  MatchConfig,
  ParticipantId,
  MatchId,
  ScoringRuleService
} from 'domain-lib';
import { createSocket, wsUrl } from './socket.js';
import { useRouter } from 'vue-router';

//************************************************************************ */
// 1. API Cloudflare-Workers
//************************************************************************ */

const api = {
  async getTournamentParticipant(tournamentId, participantId) {
    // example: const res = await fetch(`/api/tournaments/${tournamentId}/participants/${participantId}`);
    //           if (!res.ok) throw new Error('');
    //           return res.json();   // -> { playerId, displayName } etc
    console.log(tournamentId);
    await new Promise(r => setTimeout(r, 100));
    return { playerId: `player-of-${participantId}`, displayName: `Teilnehmer ${participantId}` };
  },

  // only at online and tournement Games use Domain-Events (VisitRecorded, LegFinished) and send to backend if needed
  async sendEvents({ matchId, tournamentId, events }) {
    // example: await fetch('/api/matches/events', { method: 'POST', body: JSON.stringify({ matchId, tournamentId, events }) });
    console.log(matchId, tournamentId, events);
    await new Promise(r => setTimeout(r, 50));
  }
};

// integrate the ScoringRuleService 

const scoringRuleService = new ScoringRuleService();

const rules = {
  evaluateVisit: (gameMode, remaining, score) =>
    scoringRuleService.evaluateVisit(gameMode, remaining, score) // 'INVALID' | 'BUST' | 'CHECKOUT' | 'OK'
};

//************************************************************************ */
// 2. Resolver: URL-params ->  MatchSetup (async, for each mode)
//************************************************************************ */

const DEFAULT_CONFIG = { gameMode: "BO1 Sets-BO5 Legs-SIDO-501" };

function buildConfig(p) {
  var config = undefined;
  if (p.mode === "quick") {
    config = MatchConfig.create({ gameMode: DEFAULT_CONFIG.gameMode });
  } else {
    console.log("in build config:", p);
    //TODO resolve parameter from uri.
    // wich params the uri can have?
    /**
     * mode: quick | local | online | tournament
     * Config:
     *    Sets (number)
     *    Legs (number)
     *    StartMode
     *    EndMode
     *    StartScore (number)
     * displaynameA
     * displaynameB
     * tournamentId
     * playerIdA
     * playerIdB
     * participantIdA
     * participantIDB
     * referee: participantID
     * BotLevel (number, if exist player2 is a bot)
     * 
     */

    const gameMode = String(`BO${p.sets} Sets-BO${p.legs} Legs-${p.startMode}${p.endMode}-${p.startScore}`);
    console.log("uri GameMode:", gameMode);
    config = MatchConfig.create({gameMode});
    console.log(config);
  }

  return config;
}

// quick / local: all needed infos in uri
async function resolveLocal(p) {
  console.log("in resolver");
  var nameA = "Player1";
  var nameB = "Player2";
  if (p.displayNameA != null) {
    nameA = p.displayNameA;
  }
  if (p.displayNameB != null) {
    nameB = p.displayNameB;
  }
  return {
    tournamentId: null,
    config: buildConfig(p),
    participantA: Participant.create({ participantId: ParticipantId.generate(), playerId: null, displayName: nameA }),
    participantB: Participant.create({ participantId: ParticipantId.generate(), playerId: null, displayName: nameB }),
    boardId: p.boardId ?? null
  };
}

// tournament: get displayname/ username via API 
async function resolveTournament(p) {
  if (!p.tournamentId || !p.participantIdA || !p.participantIdB) {
    throw new Error('Turniermodus needs tournamentId, participantIdA and participantIdB');
  }
  const [a, b] = await Promise.all([
    api.getTournamentParticipant(p.tournamentId, p.participantIdA),
    api.getTournamentParticipant(p.tournamentId, p.participantIdB)
  ]);
  return {
    tournamentId: p.tournamentId,
    participantA: Participant.create({ participantId: p.participantIdA, playerId: a.playerId, displayName: a.displayName }),
    participantB: Participant.create({ participantId: p.participantIdB, playerId: b.playerId, displayName: b.displayName }),
    config: buildConfig(p),
    boardId: p.boardId ?? null
  };
}

const resolvers = {
  quick: resolveLocal,
  local: resolveLocal,
  tournament: resolveTournament
};

// Modes whose match lives on the game-worker (one Durable Object per match, same route
// for challenge and tournament games). The server holds the state: this client only sends
// commands and applies what the server confirms.
// Tournament games are played the same way: the board device connects with ?boardId=<its secret id> and enters for both players (you: null).
//
//   WS /api/games/:matchId/ws
//   client -> server  { type: 'command', requestId, command }
//                     { type: 'cancel', requestId }                  any player, on turn or not
//                     command = { type:'visit', score, usedDarts, isRest } | { type:'undo' } | { type:'switchPlayer' }
//   server -> client  { type: 'sync', matchId, config: { gameMode }, participantA, participantB,
//                       you, commands: [{ seq, command }] }   full state on every (re)connect;
//                       participantX = { participantId, playerId, displayName };
//                       you = my participantId, or null = may enter for both (referee / shared device)
//                     { type: 'applied', seq, command, requestId? }   to everybody
//                     { type: 'rejected', requestId, reason }         to the sender only
//                     { type: 'error', reason }                       fatal
//                     { type: 'cancelled', by, requestId? }           a player cancelled, to everybody
const REMOTE_MODES = new Set(['online', 'tournament']);

//************************************************************************ */
// 3. Sync: MatchSetup -> Match, create Leg, Interface-Data
//************************************************************************ */

function buildMatch(setup) {
  const match = Match.create({
    matchId: setup.matchId ?? MatchId.generate(),
    tournamentId: setup.tournamentId,
    config: setup.config,
    participantA: setup.participantA,
    participantB: setup.participantB,
    referee: null,
    boardIds: setup.boardId ? [setup.boardId] : []
  });
  match.start();
  return match;
}

// creates a Leg of a Match, at start Leg 1. Legnumber increases wich each leg
function createLeg(match, lastStarter=null) {
  const legNumber = match._legOutcomes.length + 1;
  var starter = null;
  if (!lastStarter){
    starter = legNumber % 2 === 1 ? match.participantA.participantId : match.participantB.participantId;
  }else{
    starter = lastStarter  === match.participantB.participantId ? match.participantA.participantId : match.participantB.participantId;
  } 
  
  if (!starter) throw new Error('leg needs a starting Participant');
  return Leg.create({
    matchId: match.matchId,
    legNumber,
    matchConfig: match._config,
    startingParticipant: starter,
    participantA: match.participantA.participantId,
    participantB: match.participantB.participantId,
    boardIdA: match._boardIds[0] ?? null,
    boardIdB: null,
    rules
  });
}

function toInterfaceData(match, leg) {
  console.log('Leg:', leg);

  console.log("anfang current score");

  const currentScore = () => {
    const setWinsA = match.countSetWins(
      match.participantA.participantId
    );

    const setWinsB = match.countSetWins(
      match.participantB.participantId
    );

    const legWinsA = match.countLegWins(
      match.participantA.participantId
    );

    const legWinsB = match.countLegWins(
      match.participantB.participantId
    );
    console.log("ende current score");
    return `${setWinsA}:${setWinsB}-${legWinsA}:${legWinsB}`;
  };

  const player = p => ({
    name: p.displayName,
    score: leg.remainingFor(p.participantId),
    isActive: leg.activePlayer() === p.participantId,

    isCheckable: ScoringRuleService.checkableIn(
      leg.visitList
        .filter(v => v.participantId === p.participantId)
        .at(-1)?.remainingScore ?? leg.startScore,
      leg.matchConfig
    ),

    isBogey: ScoringRuleService.isBogey(
      leg.visitList
        .filter(v => v.participantId === p.participantId)
        .at(-1)?.remainingScore ?? leg.startScore,
      leg.matchConfig
    )
  });

  const history = p => ({
    columns: [{ key: 'score', label: 'Score' }, { key: 'points', label: 'Points' }],
    rows: leg.visitList
      .filter(v => v.participantId === p.participantId)
      .map(v => ({ score: v.remainingScore, points: v.score ? v.score : "" }))
  });

  console.log(player(match.participantA));
  console.log(player(match.participantB));

  return {
    data: {
      gameData: {
        gameMode: {
          name: match._config.gameMode,
          sets: match._config.setsToWin > 1 ? true : false
        },
        players: {
          player1: player(match.participantA),
          player2: player(match.participantB)
        },
        currentStatus: currentScore()
      },
      historyData: {
        player1History: history(match.participantA),
        player2History: history(match.participantB)
      }
    }
  };
}

const toParticipant = p =>
  Participant.create({ participantId: p.participantId, playerId: p.playerId, displayName: p.displayName });

//************************************************************************ */
// 4. Composable for the View
//************************************************************************ */

export function useGameSession(params) {
  const router = useRouter();
  const mode = params.mode ?? 'quick';
  const remote = REMOTE_MODES.has(mode);

  const status = ref('idle');      // idle | loading | ready | error
  const error = ref(null);         // Error at loading
  const inputError = ref(null);    // InputError
  const syncError = ref(null);     // Error while api call
  const match = shallowRef(null);  // Error caused by no Domain Object
  const leg = shallowRef(null);    // Error caused by no Domain Object
  const version = ref(0);          // increase after each mutation

  // remote only
  const connected = ref(true);        // websocket state
  const myParticipantId = ref(null);  // my side, null = may enter for both players
  const cancelled = ref(null);        // match cancelled: { by: participantId, byMe: boolean }
  let socket = null;
  let lastSeq = 0;                    // last server command applied

  let syncQueue = Promise.resolve(); // queuing sync calls like api

  async function start() {
    status.value = 'loading';
    error.value = null;
    try {
      if (remote) {
        if (!params.matchId) throw new Error(`${mode} mode needs matchId`);
        if (mode === 'tournament' && !params.boardId) throw new Error('tournament mode needs boardId');

        const query = mode === 'tournament' ? `?boardId=${encodeURIComponent(params.boardId)}` : '';
        socket = createSocket(wsUrl(`/games/${params.matchId}/ws${query}`), {
          onMessage: handleMessage,
          onStatus: s => { connected.value = s; }
        });
        await socket.open();       // status becomes 'ready' with the first 'sync'
        return;
      }

      const resolve = resolvers[mode];
      if (!resolve) throw new Error(`Unknown resolver: ${mode}`);

      const newMatch = buildMatch(await resolve({ ...params, mode }));
      match.value = newMatch;
      leg.value = createLeg(newMatch);   // first leg at match start
      status.value = 'ready';
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      status.value = 'error';
      socket?.close();
    }
  }

  const interfaceData = computed(() => {
    version.value;
    return match.value && leg.value ? toInterfaceData(match.value, leg.value) : null;
  });

  const isFinished = computed(() => {
    version.value;
    return match.value?._isFinished ?? false;
  });

  const result = computed(() => {
    version.value;
    return match.value?._result ?? null;
  });

  // TODO in frontend remote: the view disables the input while it is not my turn 
  const isMyTurn = computed(() => {
    version.value;
    if (!remote || !myParticipantId.value) return true;
    return leg.value?.activePlayer() === myParticipantId.value;
  });


  // Changes leg and match objects, nothing happens if input is illegal
  function applyVisit(score, usedDarts, isRest) {
    //TODO safe data of legs for local stats integrate wirt stats bounded context
    const currentMatch = match.value;
    const currentLeg = leg.value;

    currentLeg.recordVisit({ score: score, usedDarts: usedDarts, isRest: isRest }); 

    const events = currentLeg.pullDomainEvents();

    for (const event of events) {
      if (event.type === "LegFinished") {
        currentMatch.recordLegOutcome({
          legNumber: event.legNumber,
          winnerId: event.winnerId,
          checkoutScore: event.checkoutScore,
          usedDarts: event.usedDarts
        });

        if (!currentMatch._isFinished) {
          console.log(currentMatch);
          leg.value = createLeg(currentMatch, leg.value.startingParticipant);
        } else{ // TODO rout first to stats view of the match
          if (mode === "quick" || mode === "local"){
            router.push('/config'); 
          } else if (mode == "online") {
            router.push('/dashboard'); 
          } else{
            // tournament: back to the board of this device (boardId and number are kept in the browser)
            router.push({
              path: `/tournament/${currentMatch.tournamentId}/board`,
              query: { finished: String(currentMatch.matchId) }
            });
          }
          
        }
      }
    }

    return events;
  }

  // one place that changes the domain objects from a command (server sync replay + applied)
  function applyCommand(command) {
    if (command.type === 'visit') return applyVisit(Number(command.score), command.usedDarts, command.isRest);
    if (command.type === 'undo') return leg.value.deleteLastVisit();
    if (command.type === 'switchPlayer') return leg.value.changeStartingParticipant();
    throw new Error(`Unknown command: ${command.type}`);
  }

  //  remote: messages from the game-worker 

  function handleMessage(msg) {
    try {
      if (msg.type === 'sync') handleSync(msg);
      else if (msg.type === 'applied') handleApplied(msg);
      else if (msg.type === 'cancelled') handleCancelled(msg);
      else if (msg.type === 'error') throw new Error(msg.reason);
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      status.value = 'error';
      socket.close();
    }
  }

  // full state: rebuild Match and replay the command history
  function handleSync(msg) {
    const newMatch = buildMatch({
      matchId: MatchId.create(msg.matchId),
      tournamentId: msg.tournamentId ?? null,
      config: MatchConfig.create({ gameMode: msg.config.gameMode }),
      participantA: toParticipant(msg.participantA),
      participantB: toParticipant(msg.participantB)
    });
    match.value = newMatch;
    leg.value = createLeg(newMatch);
    myParticipantId.value = msg.you;

    lastSeq = 0;
    for (const entry of msg.commands) {
      applyCommand(entry.command);
      lastSeq = entry.seq;
    }
    inputError.value = null;
    status.value = 'ready';
    version.value++;
  }

  function handleApplied({ seq, command }) {
    if (seq <= lastSeq) return;
    try {
      if (seq !== lastSeq + 1) throw new Error('Gap in command sequence');
      applyCommand(command);
      lastSeq = seq;
      inputError.value = null;
      version.value++;
    } catch (e) {
      console.error('Out of sync, requesting full state:', e);
      socket.reconnect();
    }
  }

  // somebody (me or the opponent) cancelled the match: nothing can be entered any more
  function handleCancelled(msg) {
    cancelled.value = { by: msg.by, byMe: msg.by === myParticipantId.value };
    inputError.value = null;
    version.value++;
    socket.close();
  }

  // both players may cancel at any time, whoever is on turn, resolves true when the match is cancelled
  // (the view then goes back to the dashboard), the opponent is informed through cancelled
  async function cancelGame() {
    if (!remote || cancelled.value) return true;   // quick / local: nothing on a server to cancel
    try {
      await socket.request({ type: 'cancel' });
      return true;
    } catch (e) {
      if (cancelled.value) return true;   // the opponent was faster, the match is already cancelled 
      inputError.value = e instanceof Error ? e.message : String(e);
      return false;
    }
  }

  // the state changes when the server confirms, a rejection ends up in inputError
  async function send(command) {
    if (cancelled.value) return;
    try {
      await socket.request({ type: 'command', command });
    } catch (e) {
      inputError.value = e instanceof Error ? e.message : String(e);
    }
  }

  function stop() {
    socket?.close();
  }

  
  // quick / local:only on client side
  async function persistNothing() { }

  // tournament: send Events to backend, in order
  // is a call missed it will wait in order and try netxt time
  const unsent = [];

  function persistToBackend(events) {
    unsent.push(...events);

    syncQueue = syncQueue.then(async () => {
      if (unsent.length === 0) return;

      const batch = [...unsent];
      const { matchId, tournamentId } = match.value;

      try {
        await api.sendEvents({ matchId, tournamentId, events: batch });
        unsent.splice(0, batch.length);
        syncError.value = null;
      } catch (e) {
        syncError.value = e instanceof Error ? e.message : String(e);
      }
    });

    return syncQueue;
  }

  const persisters = {
    quick: persistNothing,
    local: persistNothing,
    tournament: persistToBackend
  };

  // input from Scoring Interface View
  async function submitThrow(value, isRest = false, usedDarts = 3) {
    inputError.value = null;
    if (status.value !== 'ready' || !leg.value || match.value._isFinished) return;
    if (remote) return send({ type: 'visit', score: Number(value), usedDarts, isRest });

    let events = [];
    try {
      events = applyVisit(Number(value), usedDarts, isRest);
    } catch (e) {
      console.error('Throw rejected:', e);
      inputError.value = e instanceof Error ? e.message : String(e);
    } finally {
      version.value++;   // change Interface
    }

    if (events.length > 0) {
      await persisters[mode](events);
    }
  }

  // RestEvent

  async function submitRest(value, usedDarts = 3) {
    await submitThrow(value, true, usedDarts);

  }

  // On-Hold CheckoutEvent

  async function submitCheckout(value) {
    await submitRest(0, value);
  }

  // UndoEvent

  async function undoVisit() {
    if (status.value !== 'ready' || !leg.value || match.value?._isFinished) {
      return;
    }
    if (remote) return send({ type: 'undo' });

    try {
      await undoHandlers[mode]();
      version.value++;
      inputError.value = null;
    } catch (e) {
      console.error('Undo rejected:', e);
      inputError.value = e instanceof Error ? e.message : String(e);
    }
  }

  const undoHandlers = {
    quick: undoVisitLocally,
    local: undoVisitLocally,
    tournament: undoVisitOnBackend
  }


  function undoVisitLocally() {
    if (!leg.value) return;

    leg.value.deleteLastVisit();
    version.value++;
  }

  async function undoVisitOnBackend() {
    // TODO: Undo-Operation to backend
  }

  // Switch Player 

  async function switchPlayer() {
    //TODO api call for online and tournament mode

    if (!leg.value) return;
    if (remote) return send({ type: 'switchPlayer' });
    leg.value.changeStartingParticipant();
    version.value++;
  }



  return {
    status,
    error,
    inputError,
    syncError,
    isFinished,
    result,
    interfaceData,
    connected,
    isMyTurn,
    cancelled,
    cancelGame,
    start,
    stop,            // call in onUnmounted
    submitThrow,
    submitRest,
    submitCheckout,
    undoVisit,
    switchPlayer
  };


}