import { ref } from 'vue';
import { createSocket, wsUrl } from './socket.js';

//************************************************************************ */
// Challenges are always online games. This controller only talks to the
// Game-Worker (REST + one WebSocket while waiting).
// The challenger always comes from the session, never from the request body.
//************************************************************************ */

async function http(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw new Error(problem.message ?? `Fehler ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

export function useChallenges() {
  const open = ref([]);          // open challenges of other players (lobby)
  const own = ref(null);         // my waiting challenge: { challengeId }
  const matchId = ref(null);     // set when a game starts -> view navigates to the game
  const error = ref(null);

  let socket = null;

  // one error handling for all actions
  async function run(action) {
    error.value = null;
    try {
      return await action();
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
    }
  }

  const loadOpen = () =>
    run(async () => {
      open.value = await http('GET', '/challenges');
    });

  // config = gameConfig.config of the config view
  const create = (config) =>
    run(async () => {
      const { challengeId } = await http('POST', '/challenges', config);
      own.value = { challengeId };
      await waitForAccept(challengeId);
    });

  const accept = (challengeId) =>
    run(async () => {
      const result = await http('POST', `/challenges/${challengeId}/accept`);
      matchId.value = result.matchId;
    });

  const cancel = () =>
    run(async () => {
      if (!own.value) return;
      await http('DELETE', `/challenges/${own.value.challengeId}`);
      stop();
      own.value = null;
    });

  // the challenger waits until somebody accepts
  function waitForAccept(challengeId) {
    socket = createSocket(wsUrl(`/challenges/${challengeId}/ws`), {
      onMessage: (msg) => {
        if (msg.type === 'accepted') {
          matchId.value = msg.matchId;
          own.value = null;
          stop();
        }
      }
    });
    return socket.open();
  }

  function stop() {
    socket?.close();
    socket = null;
  }

  return { open, own, matchId, error, loadOpen, create, accept, cancel, stop };
}