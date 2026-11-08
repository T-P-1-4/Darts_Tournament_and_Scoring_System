import { createSocket, wsUrl } from './socket.js';
import { reactive } from 'vue';

//************************************************************************ */
// Challenges are always online games. This controller only talks to the
// Game-Worker (REST + one WebSocket while waiting).
// The challenger always comes from the session, never from the request body.
//************************************************************************ */

// TEMP (debug), no automatic cleanup, the challenge stays in the database
// Delete it by hand, the cron removes it after 60-75 min
const KEEP_CHALLENGE = true;

const log = (...args) => console.log('[ChallengeController]', ...args);

async function http(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw new Error(problem.error ?? problem.message ?? `Error ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

// status: idle | creating | waiting | accepted | cancelled | error   (an overlay can use this later)
const state = reactive({ status: 'idle', challengeId: null, matchId: null, error: null, open: [] });

let socket = null;
let finish = null;   // resolves the promise returned by create()

function setStatus(status, extra = {}) {
  Object.assign(state, { status, ...extra });
  log('status ->', status, extra);
}

const errorMessage = (e) => (e instanceof Error ? e.message : String(e));

function closeSocket() {
  socket?.close();
  socket = null;
  window.removeEventListener('pagehide', onPageHide);
}

// tab closed while waiting, do not leave the challenge in the lobby
function onPageHide() {
  if (state.challengeId && !KEEP_CHALLENGE) {
    fetch(`/api/challenges/${state.challengeId}`, { method: 'DELETE', keepalive: true });
  }
}

// ends the waiting. closes the socket, sets the final status, resolves create()
function settle(status, { matchId = null, error = null } = {}) {
  closeSocket();
  setStatus(status, { matchId, error, challengeId: null });
  finish?.(matchId);
  finish = null;
}

/**
 * Creates a challenge and waits until somebody accepts it.
 * Resolves with the matchId, or null if it was cancelled / failed 
 */
async function create(config) {
  if (state.status === 'creating' || state.status === 'waiting') {
    log('create ignored, a challenge is already running');
    return null;
  }

  setStatus('creating', { challengeId: null, matchId: null, error: null });
  log('creating challenge', config);

  let challengeId = null;
  try {
    ({ challengeId } = await http('POST', '/challenges', config));
    setStatus('waiting', { challengeId });

    const result = new Promise((resolve) => { finish = resolve; });
    window.addEventListener('pagehide', onPageHide);

    socket = createSocket(wsUrl(`/challenges/${challengeId}/ws`), {
      onStatus: (connected) => log('websocket', connected ? 'connected' : 'disconnected'),
      onMessage: (msg) => {
        log('message', msg);
        if (msg.type === 'accepted') settle('accepted', { matchId: msg.matchId });
      }
    });
    await socket.open();
    log('waiting for an opponent, challengeId:', challengeId);

    return await result;
  } catch (e) {
    log('create failed:', errorMessage(e));
    // the challenge exists but nobody can wait for it
    if (challengeId && !KEEP_CHALLENGE) http('DELETE', `/challenges/${challengeId}`).catch(() => { });
    settle('error', { error: errorMessage(e) });
    return null;
  }
}

// Cancels my waiting challenge (until there is an overlay: ChallengeController.cancel() in the console)
async function cancel({ auto = false } = {}) {
  if (state.status !== 'waiting' || !state.challengeId) {
    log('nothing to cancel');
    return;
  }
  if (auto && KEEP_CHALLENGE) {
    log('debug: challenge stays in the database');
    settle('cancelled');   // resets the controller and closes the socket, the row stays
    return;
  }

  try {
    await http('DELETE', `/challenges/${state.challengeId}`);
    settle('cancelled');
  } catch (e) {
    // e.g. 404: somebody accepted in the meantime 
    log('cancel failed, still waiting:', errorMessage(e));
  }
}

// lobby side

async function loadOpen() {
  try {
    state.open = await http('GET', '/challenges');
    log('open challenges', state.open);
  } catch (e) {
    state.error = errorMessage(e);
    log('loading challenges failed:', state.error);
  }
  return state.open;
}

async function accept(challengeId) {
  try {
    const { matchId } = await http('POST', `/challenges/${challengeId}/accept`);
    setStatus('accepted', { matchId, error: null });
    return matchId;
  } catch (e) {
    state.error = errorMessage(e);
    log('accept failed:', state.error);
    return null;
  }
}

export const ChallengeController = { state, create, cancel, loadOpen, accept };

if (import.meta.env?.DEV) window.ChallengeController = ChallengeController;