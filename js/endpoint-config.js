const GAS_EXEC = /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

export function selectEndpointName(hostname) {
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return "development";
  }
  return "production";
}

export function validateGasEndpoint(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, code: "UNSET" };
  }
  if (value !== value.trim() || /[?#]/.test(value)) {
    return { ok: false, code: "INVALID" };
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, code: "INVALID" };
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") {
    return { ok: false, code: "INVALID" };
  }
  if (url.search !== "" || url.hash !== "") {
    return { ok: false, code: "INVALID" };
  }
  if (url.hostname !== "script.google.com" || !GAS_EXEC.test(url.pathname)) {
    return { ok: false, code: "INVALID" };
  }
  return { ok: true, value: `${url.origin}${url.pathname}` };
}

export function resolveConfiguredEndpoint(config, locationLike) {
  const search = locationLike && typeof locationLike.search === "string" ? locationLike.search : "";
  if (/(?:^|[?&])(apiUrl|endpoint)=/i.test(search)) {
    return { ok: false, code: "QUERY_OVERRIDE" };
  }
  const environment = selectEndpointName(locationLike && locationLike.hostname);
  const selected = config && config[environment] ? config[environment].apiUrl : "";
  const parsed = validateGasEndpoint(selected || "");
  return parsed.ok
    ? { ok: true, value: parsed.value, environment }
    : { ok: false, code: parsed.code, environment };
}

export function readResetHash(hash) {
  const text = String(hash || "");
  const match = /^#\/reset\/([A-Za-z0-9_-]{43})$/.exec(text);
  if (!match) {
    return { token: "", hash: text };
  }
  return { token: match[1], hash: "#/reset" };
}
