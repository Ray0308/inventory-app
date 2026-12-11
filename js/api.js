import { validateUuid } from "./validate.js";

const SESSIONLESS_ACTIONS = new Set([
  "auth.loginWorker",
  "auth.loginAdmin",
  "auth.requestPasswordReset",
  "auth.confirmPasswordReset",
]);
const MAX_BODY_BYTES = 4 * 1024 * 1024;

export function createRequestId() {
  return crypto.randomUUID();
}

export function createApiRequest({
  action,
  payload = {},
  token,
  requestId = createRequestId(),
} = {}) {
  if (typeof action !== "string" || action.length === 0) {
    throw new Error("action is required");
  }
  if (!validateUuid(requestId).ok) {
    throw new Error("requestId must be a UUID");
  }
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("payload must be an object");
  }

  const request = {
    apiVersion: 1,
    action,
    requestId,
    payload,
  };
  if (!SESSIONLESS_ACTIONS.has(action)) {
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("token is required");
    }
    request.token = token;
  }
  return request;
}

function unknownResult(request, reason, extra = {}) {
  return {
    outcome: "unknown",
    determined: false,
    requestId: request.requestId,
    reason,
    request,
    ...extra,
  };
}

export async function postApiRequest({
  endpoint,
  request,
  timeoutMs = 15000,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof endpoint !== "string" || endpoint.length === 0) {
    throw new Error("endpoint is required");
  }
  if (!request || typeof request !== "object") {
    throw new Error("request is required");
  }

  const body = JSON.stringify(request);
  const requestSnapshot = JSON.parse(body);
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
    return {
      outcome: "rejected",
      determined: true,
      requestId: request.requestId,
      reason: "payload_too_large",
      request: requestSnapshot,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
      },
      body,
      credentials: "omit",
      redirect: "follow",
      mode: "cors",
      signal: controller.signal,
    });
  } catch (error) {
    const reason = error && error.name === "AbortError" ? "timeout" : "network";
    return unknownResult(requestSnapshot, reason);
  } finally {
    clearTimeout(timer);
  }

  if (!response || response.ok !== true) {
    return unknownResult(requestSnapshot, "http_error", {
      status: response ? response.status : undefined,
    });
  }

  let parsed;
  try {
    parsed = await response.json();
  } catch {
    return unknownResult(requestSnapshot, "invalid_json");
  }

  if (!parsed || typeof parsed !== "object" || parsed.requestId !== request.requestId) {
    return unknownResult(requestSnapshot, "request_id_mismatch");
  }

  if (parsed.ok === true) {
    return {
      outcome: "success",
      determined: true,
      requestId: parsed.requestId,
      data: parsed.data,
      request: requestSnapshot,
    };
  }

  if (
    parsed.ok === false &&
    parsed.error &&
    typeof parsed.error === "object" &&
    typeof parsed.error.code === "string"
  ) {
    return {
      outcome: "business_error",
      determined: true,
      requestId: parsed.requestId,
      error: {
        code: parsed.error.code,
        message: typeof parsed.error.message === "string" ? parsed.error.message : "",
        retryable: parsed.error.retryable === true,
        ...(parsed.error.blockedByOther === true ? { blockedByOther: true } : {}),
      },
      request: requestSnapshot,
    };
  }

  return unknownResult(requestSnapshot, "invalid_response");
}

export async function resendApiRequest(previous, options = {}) {
  if (!previous || !previous.request) {
    throw new Error("original request is required");
  }
  return postApiRequest({
    ...options,
    request: previous.request,
  });
}
