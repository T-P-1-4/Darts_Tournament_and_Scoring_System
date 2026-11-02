import { Username, Password } from "domain-lib";

const BASE_URL = "/api/identity";
const SESSION_CACHE_MS = 60_000;

const LOGGED_OUT = Object.freeze({ loggedIn: false, playerId: null, roles: [] });

let cachedSession = null;
let cachedAt = 0;

function setSession(session) {
  cachedSession = session;
  cachedAt = Date.now();
}

function clearSession() {
  cachedSession = null;
  cachedAt = 0;
}

/**
 * Single place for all calls to the Pages Function proxy.
 * Never throws: returns { ok, status, data } or { ok, status, error }.
 */
async function request(method, path, body) {
  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
    });

    const data = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: data?.error ?? "Request failed.",
      };
    }
    return { ok: true, status: response.status, data };
  } catch {
    return { ok: false, status: 0, error: "Network error, please try again." };
  }
}

export const identificationController = {
  /**
   * Registers a new player. Does NOT log in.
   */
  async register(username, password) {
    console.log("in register controller");
    try {
      Username.create(username);
      Password.assertValidPlain(password);
    } catch (err) {
      return { ok: false, status: 400, error: err.message };
    }
    return request("POST", "/register", { username, password });
  },

  /** Logs in. The backend sets the HttpOnly session cookie. */
  async login(username, password) {
    console.log("in login controller");
    if (typeof username !== "string" || username.trim() === "" || !password) {
      return { ok: false, status: 400, error: "Please enter username and password." };
    }

    const result = await request("POST", "/login", { username, password });
    if (result.ok) {
      setSession({
        loggedIn: true,
        playerId: result.data.playerId,
        roles: result.data.roles,
      });
    }
    return result;
  },

  /** Logs out and clears the cookie. */
  async logout() {
    const result = await request("POST", "/logout");
    clearSession();
    return result;
  },

  /** Deletes the own account (the backend publishes PlayerDeleted). */
  async deleteAccount() {
    const result = await request("DELETE", "/me");
    if (result.ok) clearSession();
    return result;
  },

  /**
   * Current session { loggedIn, playerId, roles }.
   * Only for the UI (show/hide things). The backend decides on real access.
   */
  async getSession({ force = false } = {}) {
    const fresh = cachedSession && Date.now() - cachedAt < SESSION_CACHE_MS;
    if (!force && fresh) return cachedSession;

    const result = await request("GET", "/me");
    if (!result.ok) return LOGGED_OUT;

    const session = result.data.loggedIn
      ? { loggedIn: true, playerId: result.data.playerId, roles: result.data.roles }
      : LOGGED_OUT;
    setSession(session);
    return session;
  },

  async isLoggedIn() {
    return (await this.getSession()).loggedIn;
  },

  async getRoles() {
    return (await this.getSession()).roles;
  },

  /** Quick UI check based on the cached session. */
  async hasRole(role) {
    return (await this.getRoles()).includes(role);
  },

  /**
   * Auth check by the backend, for route guards.
   * Without a role: is the user logged in? Returns false on any error.
   */
  async hasAccess(role) {
    const query = role ? `?role=${encodeURIComponent(role)}` : "";
    const result = await request("GET", `/access${query}`);
    return result.ok && result.data.allowed === true;
  },
};

export default identificationController;