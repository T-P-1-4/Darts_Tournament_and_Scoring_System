const REQUEST_TIMEOUT_MS = 8000;
const RECONNECT_DELAY_MS = 2000;

// same origin, the login session cookie is sent with the handshake
export function wsUrl(path) {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}/api${path}`;
}

/**
 * Thin WebSocket wrapper: JSON messages, auto reconnect, request/answer by requestId.
 * onMessage receives EVERY message (also the answer to a request) before the
 */
export function createSocket(url, { onMessage, onStatus = () => {} }) {
  let ws = null;
  let stopped = false;
  let counter = 0;
  const pending = new Map(); // requestId -> { resolve, reject, timer }

  function open() {
    return new Promise((resolve, reject) => {
      ws = new WebSocket(url);

      ws.onopen = () => {
        onStatus(true);
        resolve();
      };

      ws.onerror = () => reject(new Error('Server connection not possible'));

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        onMessage(msg);

        const request = pending.get(msg.requestId);
        if (!request) return;
        pending.delete(msg.requestId);
        clearTimeout(request.timer);
        if (msg.type === 'rejected') request.reject(new Error(msg.reason));
        else request.resolve(msg);
      };

      ws.onclose = () => {
        onStatus(false);
        pending.forEach((r) => {
          clearTimeout(r.timer);
          r.reject(new Error('lost server connection'));
        });
        pending.clear();
        if (!stopped) {
          setTimeout(() => {
            if (!stopped) open().catch(() => {});
          }, RECONNECT_DELAY_MS);
        }
      };
    });
  }

  function request(payload) {
    if (ws?.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('no server connection'));
    }

    const requestId = `${Date.now()}-${++counter}`;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(requestId);
        reject(new Error('No server connection'));
      }, REQUEST_TIMEOUT_MS);

      pending.set(requestId, { resolve, reject, timer });
      ws.send(JSON.stringify({ ...payload, requestId }));
    });
  }

  return {
    open,
    request,
    reconnect: () => ws?.close(),   // onclose reconnects -> server sends the full state again
    close() {
      stopped = true;
      ws?.close();
    }
  };

  // TODO WebSocketServer for ESP local Network game connection
}