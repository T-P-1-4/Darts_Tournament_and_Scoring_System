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
    throw new Error('Turniermodus braucht tournamentId, participantIdA und participantIdB');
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

async function resolveOnline() {
  throw new Error('Onlinemodus noch nicht implementiert');
}

const resolvers = {
  quick: resolveLocal,
  local: resolveLocal,
  tournament: resolveTournament,
  online: resolveOnline
};

//************************************************************************ */
// 3. Sync: MatchSetup -> Match, create Leg, Interface-Data
//************************************************************************ */

function buildMatch(setup) {
  const match = Match.create({
    matchId: MatchId.generate(),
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
function createLeg(match) {
  const legNumber = match._legOutcomes.length + 1;
  const starter = legNumber % 2 === 1 ? match.participantA : match.participantB;
  return Leg.create({
    matchId: match.matchId,
    legNumber,
    matchConfig: match._config,
    startingParticipant: starter.participantId,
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

//************************************************************************ */
// 4. Composable for the View
//************************************************************************ */

export function useGameSession(params) {
  const mode = params.mode ?? 'quick';

  const status = ref('idle');      // idle | loading | ready | error
  const error = ref(null);         // Error at loading
  const inputError = ref(null);    // InputError
  const syncError = ref(null);     // Error while api call
  const match = shallowRef(null);  // Error caused by no Domain Object
  const leg = shallowRef(null);    // Error caused by no Domain Object
  const version = ref(0);          // increase after each mutation

  let syncQueue = Promise.resolve(); // queuing sync calls like api

  async function start() {
    status.value = 'loading';
    error.value = null;
    try {
      const resolve = resolvers[mode];
      if (!resolve) throw new Error(`Unknown resolver: ${mode}`);

      const newMatch = buildMatch(await resolve({ ...params, mode }));
      match.value = newMatch;
      leg.value = createLeg(newMatch);   // first leg at match start
      status.value = 'ready';
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      status.value = 'error';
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
          leg.value = createLeg(currentMatch);
        }
      }
    }

    return events;
  }

  
  // quick / local:only on client side
  async function persistNothing() { }

  // tournament / online: send Events to backend, in order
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
    tournament: persistToBackend,
    online: persistToBackend
  };

  // input from Scoring Interface View
  async function submitThrow(value, isRest = false, usedDarts = 3) {
    inputError.value = null;
    if (status.value !== 'ready' || !leg.value || match.value._isFinished) return;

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
    tournament: undoVisitOnBackend,
    online: undoVisitOnBackend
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
    start,
    submitThrow,
    submitRest,
    submitCheckout,
    undoVisit,
    switchPlayer
  };


}