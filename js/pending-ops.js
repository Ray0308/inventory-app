export const PENDING_STORAGE_KEY = "inventory.pending.operations";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function scopeKey(token) {
  let hash = 0;
  const text = String(token || "");
  for (let index = 0; index < text.length; index += 1) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

const RECORD_PREFIX = PENDING_STORAGE_KEY + ".";

function recordKey(scope, requestId) {
  return RECORD_PREFIX + scope + "." + requestId;
}

function keys(storage) {
  return Array.from({ length: storage?.length || 0 }, (_, index) => storage.key(index))
    .filter((key) => key && key.startsWith(RECORD_PREFIX));
}

function read(storage, key) {
  try {
    return JSON.parse(storage?.getItem(key) || "null");
  } catch {
    return null;
  }
}

export function listPending(storage, scope, now = Date.now()) {
  const result = new Map();
  const fresh = (record) => record && now - Date.parse(record.updatedAt) < MAX_AGE_MS;
  const legacy = read(storage, PENDING_STORAGE_KEY);
  if (Array.isArray(legacy)) {
    const retained = legacy.filter(fresh);
    if (!retained.length) {
      storage.removeItem(PENDING_STORAGE_KEY);
    } else if (retained.length !== legacy.length) {
      storage.setItem(PENDING_STORAGE_KEY, JSON.stringify(retained));
    }
    for (const item of retained) {
      if (item.scope === scope) result.set(item.requestId, item);
    }
  }
  for (const key of keys(storage)) {
    const record = read(storage, key);
    if (!fresh(record)) {
      storage.removeItem(key);
    } else if (record.scope === scope) {
      result.set(record.requestId, record);
    }
  }
  return [...result.values()];
}

export function recoverPending(storage, scope, now = Date.now()) {
  const records = listPending(storage, scope, now);
  for (const record of records) {
    if (record.status === "sending") {
      record.status = "unknown";
      if (!putPending(storage, record)) {
        const legacy = read(storage, PENDING_STORAGE_KEY);
        if (Array.isArray(legacy)) {
          const match = legacy.find((item) => item.scope === scope && item.requestId === record.requestId);
          if (match) {
            match.status = "unknown";
            storage.setItem(PENDING_STORAGE_KEY, JSON.stringify(legacy));
          }
        }
      }
    }
  }
  return records;
}

export function putPending(storage, record) {
  try {
    if (!storage) return false;
    storage.setItem(recordKey(record.scope, record.requestId), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function dropPending(storage, scope, requestId) {
  storage?.removeItem(recordKey(scope, requestId));
  const legacy = read(storage, PENDING_STORAGE_KEY);
  if (Array.isArray(legacy) && legacy.some((item) => item.scope === scope && item.requestId === requestId)) {
    const remaining = legacy.filter((item) => item.scope !== scope || item.requestId !== requestId);
    if (remaining.length) storage.setItem(PENDING_STORAGE_KEY, JSON.stringify(remaining));
    else storage.removeItem(PENDING_STORAGE_KEY);
  }
}

export function clearPending(storage) {
  for (const key of keys(storage)) storage.removeItem(key);
  storage?.removeItem(PENDING_STORAGE_KEY);
}

function normalize(value) {
  if (Array.isArray(value)) {
    return value.map(normalize);
  }
  if (value && typeof value === "object") {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      if (key === "expectedVersion" || value[key] === undefined) {
        continue;
      }
      result[key] = normalize(value[key]);
    }
    return result;
  }
  return value;
}

export function sameUserPayload(left, right) {
  return JSON.stringify(normalize(left)) === JSON.stringify(normalize(right));
}
