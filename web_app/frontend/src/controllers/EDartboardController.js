import { ref, computed, onUnmounted } from 'vue';
import { createSocket } from './socket.js';

/**
 * E-Dartboard (ESP) connection of the scoring interface
 *
 * The ESP is a local input controller: it buffers up to 3 darts and sends its FULL state
 * on every change. This composable turns a complete recording (state INPUT_3) into ONE
 * visit score for the existing scoring input (handleSubmit in the view) and then confirms
 * the recording with clear { recordId }
 *
 * Exactly-once handling of a recording 
 * ESP protocol: see ScoringServer.h in the iot project
 */

const DEVICES_KEY = 'edartboard:devices';
const PROCESSED_KEY = 'edartboard:processed';
const DEFAULT_PORT = 81;

// localStorage helpers

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // best practice
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Accepts "scoring-3456", "scoring-3456.local", "192.168.1.50", "192.168.1.50:81", "ws://scoring-3456.local:81/".
 * Only .local names and IPv4 literals are allowed
 */
export function parseDeviceAddress(raw) {
  let text = String(raw ?? '').trim().toLowerCase();
  text = text.replace(/^wss?:\/\//, '').replace(/\/.*$/, '');
  if (!text) throw new Error('Please enter the hostname or IP address of the E-Dartboard');

  let port = DEFAULT_PORT;
  const portMatch = text.match(/^(.*):(\d{1,5})$/);
  if (portMatch) {
    text = portMatch[1];
    port = Number(portMatch[2]);
  }

  const isIpv4 = /^(\d{1,3})(\.\d{1,3}){3}$/.test(text) && text.split('.').every((n) => Number(n) <= 255);
  if (isIpv4) return { host: text, port };

  if (/^[a-z0-9-]+$/.test(text)) text += '.local';
  if (!/^[a-z0-9-]+\.local$/.test(text)) {
    throw new Error('Use the .local hostname (e.g. scoring-3456.local) or the IP address of the device');
  }
  return { host: text, port };
}

const deviceKey = (device) => `${device.host}:${device.port}`;

const visitScore = (darts) => darts.reduce((sum, d) => sum + d.segment * d.multiplier, 0);

export function useEDartboard() {
  const devices = ref(readStorage(DEVICES_KEY, []));         // [{ host, port, token, name?, deviceId? }]
  const connection = ref('disconnected');                    // disconnected | connecting | authenticating | connected | error
  const connectionError = ref(null);
  const deviceInfo = ref(null);                              // 'hello' of the ESP
  const boardState = ref(null);                              // last full 'state' of the ESP
  const lastNotice = ref(null);                              // e.g. board dart ignored because the buffer is full
  const processedKey = ref(null);

  let socket = null;
  let activeDevice = null;

  // saved devices 

  function saveDevice(device) {
    const key = deviceKey(device);
    const index = devices.value.findIndex((d) => deviceKey(d) === key);
    const next = [...devices.value];
    if (index >= 0) next[index] = { ...next[index], ...device };
    else next.push(device);
    devices.value = next;
    writeStorage(DEVICES_KEY, next);
  }

  function removeDevice(device) {
    const key = deviceKey(device);
    devices.value = devices.value.filter((d) => deviceKey(d) !== key);
    writeStorage(DEVICES_KEY, devices.value);
    const processed = readStorage(PROCESSED_KEY, {});
    delete processed[key];
    writeStorage(PROCESSED_KEY, processed);
  }

  // connection 

  function fail(message) {
    connectionError.value = message;
    connection.value = 'error';
    socket?.close();
    socket = null;
  }

  async function authenticate() {
    connection.value = 'authenticating';
    try {
      // the answer to auth is the full state, onMessage stores it
      await socket.request({ type: 'auth', token: activeDevice.token });
      connection.value = 'connected';
      if (boardState.value) retryClearIfAlreadyProcessed(boardState.value);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      if (reason === 'bad_token') fail('Wrong device token');
      else if (reason === 'locked') fail('Too many wrong tokens, try again in a few seconds');
      else fail(`Authentication failed: ${reason}`);
    }
  }

  function handleMessage(msg) {
    if (msg.type === 'hello') {
      // on every (re)connect authenticate again and send the full state
      deviceInfo.value = msg;
      if (activeDevice && msg.name) saveDevice({ ...activeDevice, name: msg.name, deviceId: msg.deviceId });
      authenticate();
    } else if (msg.type === 'state') {
      boardState.value = msg;
      retryClearIfAlreadyProcessed(msg);
    } else if (msg.type === 'input_ignored') {
      lastNotice.value = { type: msg.type, reason: msg.reason, at: Date.now() };
    } else if (msg.type === 'kicked') {
      fail('Another browser took over this E-Dartboard');
    }
  }

  async function connect(device) {
    disconnect();
    activeDevice = device;
    connection.value = 'connecting';
    connectionError.value = null;
    boardState.value = null;
    deviceInfo.value = null;
    processedKey.value = readStorage(PROCESSED_KEY, {})[deviceKey(device)] ?? null;

    // must run inside the click handler, some browser asks for local network access here
    socket = createSocket(`ws://${device.host}:${device.port}`, {
      onMessage: handleMessage,
      onStatus: (isOpen) => {
        // after a lost connection createSocket reconnects by itself
        if (!isOpen && connection.value === 'connected') connection.value = 'connecting';
      }
    });

    try {
      await socket.open();
    } catch {
      fail(
        `Cannot reach ${device.host}. Is the device powered and in the same network, and is local network access ` +
        'allowed for this site in the browser?'
      );
    }
  }

  // address + token typed in the dialog
  async function connectNew({ address, token }) {
    const { host, port } = parseDeviceAddress(address);
    if (!token || !String(token).trim()) throw new Error('Please enter the device token');
    const device = { host, port, token: String(token).trim() };
    saveDevice(device);
    return connect(device);
  }

  function disconnect() {
    socket?.close();
    socket = null;
    activeDevice = null;
    connection.value = 'disconnected';
    boardState.value = null;
    deviceInfo.value = null;
  }

  onUnmounted(disconnect);

  //  complete recording -> one visit 

  // a recording that is complete and not handed over yet
  const pending = computed(() => {
    const s = boardState.value;
    if (connection.value !== 'connected' || !s || s.state !== 'INPUT_3' || s.darts?.length !== 3) return null;
    const key = `${s.bootId}:${s.recordId}`;
    if (key === processedKey.value) return null;
    return { key, recordId: s.recordId, darts: s.darts, score: visitScore(s.darts) };
  });

  function persistProcessed(key) {
    processedKey.value = key;
    if (!activeDevice) return;
    const processed = readStorage(PROCESSED_KEY, {});
    if (key === null) delete processed[deviceKey(activeDevice)];
    else processed[deviceKey(activeDevice)] = key;
    writeStorage(PROCESSED_KEY, processed);
  }

  // call right before the recording is handed to the scoring input
  const markProcessed = (key) => persistProcessed(key);
  const resetProcessed = () => persistProcessed(null);

  // Confirms a processed recording
  async function sendClear(recordId, attempts = 5) {
    for (let i = 0; i < attempts; i++) {
      if (!socket || connection.value !== 'connected') return false;   
      try {
        await socket.request({ type: 'clear', recordId });
        return true;
      } catch (e) {
        if (e instanceof Error && e.message === 'stale_record') return true;
        await sleep(1500);
      }
    }
    return false;
  }

  // the ESP still holds a recording we already processed
  function retryClearIfAlreadyProcessed(state) {
    if (state.state === 'INPUT_3' && `${state.bootId}:${state.recordId}` === processedKey.value) {
      sendClear(state.recordId);
    }
  }

  let handingOverBoardInput = false;

  async function runAsBoardInput(handOver) {
    handingOverBoardInput = true;
    try {
      return await handOver();
    } finally {
      handingOverBoardInput = false;
    }
  }

  async function clearOnManualInput() {
    if (handingOverBoardInput) return false;                         
    if (!socket || connection.value !== 'connected') return false;   
    if (boardState.value?.state === 'CLEAR') return false;           
    try {
      await socket.request({ type: 'clear', force: true });          // valid in every state
      return true;
    } catch (e) {
      console.warn('E-Dartboard could not be cleared:', e instanceof Error ? e.message : e);
      return false;
    }
  }

  // manual dart from the browser through the same submitInput() path of the ESP
  async function sendManualDart(segment, multiplier) {
    if (!socket || connection.value !== 'connected') throw new Error('E-Dartboard not connected');
    return socket.request({ type: 'input', segment, multiplier });
  }

  return {
    devices,
    connection,
    connectionError,
    deviceInfo,
    boardState,
    lastNotice,
    pending,
    connect,
    connectNew,
    disconnect,
    removeDevice,
    markProcessed,
    resetProcessed,
    sendClear,
    runAsBoardInput,
    clearOnManualInput,
    sendManualDart
  };
}