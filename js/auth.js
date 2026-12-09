import { createApiRequest, postApiRequest } from "./api.js";

export const SESSION_KEY = "inventory.auth.session";

export function createAuthClient({
  endpoint,
  fetchImpl,
  storage,
  now = () => Date.now(),
  timeoutMs,
} = {}) {
  if (typeof endpoint !== "string" || endpoint.length === 0) {
    throw new Error("endpoint is required");
  }
  if (typeof localStorage !== "undefined" && storage === localStorage) {
    throw new Error("localStorage is not allowed");
  }

  let memorySession = null;

  function readSession() {
    if (memorySession) {
      return memorySession;
    }
    if (!storage) {
      return null;
    }
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw);
      memorySession = parsed;
      return parsed;
    } catch {
      storage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function writeSession(session) {
    memorySession = session;
    if (!storage) {
      return;
    }
    if (!session) {
      storage.removeItem(SESSION_KEY);
      return;
    }
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function currentSession() {
    const session = readSession();
    if (!session || typeof session.expiresAt !== "string") {
      return null;
    }
    if (Date.parse(session.expiresAt) <= now()) {
      writeSession(null);
      return null;
    }
    return {
      token: session.token,
      role: session.role,
      issuedAt: session.issuedAt,
      expiresAt: session.expiresAt,
    };
  }

  async function login(action, payload) {
    const request = createApiRequest({ action, payload });
    const result = await postApiRequest({ endpoint, request, fetchImpl, timeoutMs });
    if (
      result.outcome === "success" &&
      result.data &&
      typeof result.data.token === "string"
    ) {
      writeSession({
        token: result.data.token,
        role: result.data.role,
        issuedAt: result.data.issuedAt,
        expiresAt: result.data.expiresAt,
      });
    }
    return result;
  }

  return {
    loginWorker(pin, workerName) {
      const payload = { pin };
      if (workerName) {
        payload.workerName = workerName;
      }
      return login("auth.loginWorker", payload);
    },
    loginAdmin(password) {
      return login("auth.loginAdmin", { password });
    },
    currentSession,
    async confirmSession() {
      const session = currentSession();
      if (!session) {
        return { outcome: "business_error", error: { code: "UNAUTHENTICATED", message: "", retryable: false } };
      }
      const request = createApiRequest({
        action: "auth.session",
        token: session.token,
        payload: {},
      });
      const result = await postApiRequest({ endpoint, request, fetchImpl, timeoutMs });
      if (result.outcome !== "success") {
        if (result.outcome === "business_error" && result.error && result.error.code === "UNAUTHENTICATED") {
          writeSession(null);
        }
        return result;
      }
      return result;
    },
    async logout() {
      const session = currentSession();
      if (!session) {
        writeSession(null);
        return { outcome: "business_error", error: { code: "UNAUTHENTICATED", message: "", retryable: false } };
      }
      const request = createApiRequest({
        action: "auth.logout",
        token: session.token,
        payload: {},
      });
      const result = await postApiRequest({ endpoint, request, fetchImpl, timeoutMs });
      if (result.outcome === "success") {
        writeSession(null);
      }
      return result;
    },
  };
}
