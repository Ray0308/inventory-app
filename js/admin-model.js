import {
  validateAcquisitionDateMonth,
  validateAcquisitionType,
  validateAssetNo,
  validateCondition,
  validatePurchaseUrl,
  validateUuid,
} from "./validate.js";

const FORMULA_PATTERN = /^[=+\-@\t\r]/;

export const PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const CONDITION_LABELS = {
  A: "問題なし",
  B: "整備必要・整備可能",
  C: "整備不可・交換推奨",
  D: "故障・使用不可",
  F: "廃棄予定",
};

export const LIFECYCLE_LABELS = {
  ACTIVE: "有効",
  DISPOSED: "廃棄済み",
};

export const ACQUISITION_LABELS = {
  PURCHASE: "購入",
  GIFT: "譲受",
  UNKNOWN: "不明",
};

export const SUMMARY_UNAVAILABLE = "全件を確認できないため、件数は表示しません。";
export const LIST_FAILED = "一覧を取得できませんでした。";
export const LIST_EMPTY = "該当する資産はありません。";

export function masterLabel(row) {
  if (!row || typeof row.name !== "string") {
    return "（マスタなし）";
  }
  return row.enabled === true ? row.name : `${row.name}（無効）`;
}

export function masterName(rows, idKey, id) {
  const row = (rows || []).find((item) => item[idKey] === id);
  return masterLabel(row);
}

export function categoryChoices(categories, currentId, includeDisabled) {
  return (categories || []).filter((row) => {
    if (currentId && row.categoryId === currentId) {
      return true;
    }
    return includeDisabled || row.enabled === true;
  });
}

export function itemTypeChoices(itemTypes, categoryId, currentId) {
  return (itemTypes || []).filter((row) => {
    if (row.categoryId !== categoryId) {
      return false;
    }
    if (currentId && row.itemTypeId === currentId) {
      return true;
    }
    return row.enabled === true;
  });
}

export function locationChoices(locations, currentId, includeDisabled) {
  return (locations || []).filter((row) => {
    if (currentId && row.locationId === currentId) {
      return true;
    }
    return includeDisabled || row.enabled === true;
  });
}

export function filterItemTypes(itemTypes, categoryId) {
  return (itemTypes || []).filter((row) => !categoryId || row.categoryId === categoryId);
}

export function locationNeedsDetail(locations, locationId) {
  const location = (locations || []).find((row) => row.locationId === locationId);
  return Boolean(location && location.allowDetail === true);
}

function readText(value, maxLength, required, label) {
  if (typeof value !== "string") {
    return { ok: false, message: `${label}は文字で入力してください。` };
  }
  if (required && value.replace(/^\s+|\s+$/g, "") === "") {
    return { ok: false, message: `${label}は必須です。` };
  }
  if (value === "") {
    return { ok: true, value: "" };
  }
  if (value.length > maxLength) {
    return { ok: false, message: `${label}が長すぎます。` };
  }
  if (FORMULA_PATTERN.test(value)) {
    return { ok: false, message: `${label}の先頭には数式記号を使えません。` };
  }
  return { ok: true, value };
}

function usableMaster(row, id, currentId, label) {
  if (!id) {
    return `${label}は必須です。`;
  }
  if (!row) {
    return `${label}が見つかりません。`;
  }
  if (row.enabled !== true && id !== currentId) {
    return "無効なマスタは新しく選択できません。";
  }
  return "";
}

export function validateAssetInput(input, masters, asset) {
  const errors = {};
  const current = asset || {};
  const categories = masters && masters.categories ? masters.categories : [];
  const itemTypes = masters && masters.itemTypes ? masters.itemTypes : [];
  const locations = masters && masters.locations ? masters.locations : [];
  const category = categories.find((row) => row.categoryId === input.categoryId);
  const categoryError = usableMaster(category, input.categoryId, current.categoryId || "", "カテゴリ");
  if (!validateUuid(input.categoryId || "").ok || categoryError) {
    errors.categoryId = categoryError || "カテゴリは必須です。";
  }
  const itemType = itemTypes.find((row) => row.itemTypeId === input.itemTypeId);
  const itemError = usableMaster(itemType, input.itemTypeId, current.itemTypeId || "", "品目区分");
  if (!validateUuid(input.itemTypeId || "").ok || itemError) {
    errors.itemTypeId = itemError || "品目区分は必須です。";
  } else if (category && itemType.categoryId !== category.categoryId) {
    errors.itemTypeId = "品目区分がカテゴリと一致しません。";
  }
  const name = readText(input.name, 200, true, "資産名");
  if (!name.ok) {
    errors.name = name.message;
  }
  const location = locations.find((row) => row.locationId === input.locationId);
  const locationError = usableMaster(location, input.locationId, current.locationId || "", "保管場所");
  if (!validateUuid(input.locationId || "").ok || locationError) {
    errors.locationId = locationError || "保管場所は必須です。";
  }
  const detailRequired = Boolean(location && location.allowDetail === true);
  const detail = readText(input.locationDetail || "", 500, detailRequired, "保管場所詳細");
  if (!detail.ok) {
    errors.locationDetail = detail.message;
  }
  if (!validateCondition(input.condition || "").ok) {
    errors.condition = "状態評価は必須です。";
  }
  if (!validateAcquisitionType(input.acquisitionType || "").ok) {
    errors.acquisitionType = "入手方法は必須です。";
  }
  const dateValue = input.monthUnknown === true ? "" : input.acquisitionDate || "";
  const monthValue = input.monthUnknown === true ? "" : input.acquisitionMonth || "";
  const dated = validateAcquisitionDateMonth(dateValue, monthValue);
  if (!dated.ok) {
    errors.acquisitionDate = "入手日と入手年月が一致しません。両方を空にすると年月不明になります。";
  }
  const source = readText(input.source || "", 500, false, "入手元");
  if (!source.ok) {
    errors.source = source.message;
  }
  const note = readText(input.note || "", 2000, false, "備考");
  if (!note.ok) {
    errors.note = note.message;
  }
  const purchaseUrl = validatePurchaseUrl(input.purchaseUrl || "");
  if (!purchaseUrl.ok) {
    errors.purchaseUrl = "購入URLは空欄か、httpまたはhttpsのURLにしてください。";
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  const fields = {
    categoryId: category.categoryId,
    itemTypeId: itemType.itemTypeId,
    name: name.value,
    locationId: location.locationId,
    locationDetail: detail.value,
    condition: input.condition,
    acquisitionType: input.acquisitionType,
    acquisitionDate: dated.value.acquisitionDate,
    acquisitionMonth: dated.value.acquisitionMonth,
    source: source.value,
    purchaseUrl: purchaseUrl.value,
    note: note.value,
  };
  if (!asset) {
    return { ok: true, payload: fields };
  }
  if (!validateUuid(asset.assetId).ok || !Number.isInteger(asset.version) || asset.version < 1) {
    return { ok: false, errors: { form: "更新対象の版が不明です。最新情報を再取得してください。" } };
  }
  return {
    ok: true,
    payload: {
      assetId: asset.assetId,
      expectedVersion: asset.version,
      ...fields,
    },
  };
}

export function buildListPayload(filters) {
  const page = filters && filters.page;
  if (!Number.isInteger(page) || page < 1) {
    return { ok: false, message: "ページが不正です。" };
  }
  const payload = { page, pageSize: PAGE_SIZE };
  if (filters.assetNo) {
    const assetNo = validateAssetNo(filters.assetNo);
    if (!assetNo.ok) {
      return { ok: false, message: "資産番号は CC-TT-YYMM-NNNN の完全一致で入力してください。" };
    }
    payload.assetNo = assetNo.value;
  }
  if (filters.name) {
    const name = readText(filters.name, 200, false, "資産名");
    if (!name.ok || name.value === "") {
      return { ok: false, message: "資産名の検索条件を確認してください。" };
    }
    payload.name = name.value;
  }
  for (const key of ["categoryId", "itemTypeId", "locationId"]) {
    if (!filters[key]) {
      continue;
    }
    if (!validateUuid(filters[key]).ok) {
      return { ok: false, message: "絞り込みの選択が不正です。" };
    }
    payload[key] = filters[key];
  }
  if (filters.condition) {
    if (!validateCondition(filters.condition).ok) {
      return { ok: false, message: "状態評価が不正です。" };
    }
    payload.condition = filters.condition;
  }
  if (filters.lifecycle) {
    if (filters.lifecycle !== "ACTIVE" && filters.lifecycle !== "DISPOSED") {
      return { ok: false, message: "ライフサイクルが不正です。" };
    }
    payload.lifecycle = filters.lifecycle;
  }
  if (filters.excludeRunId) {
    if (!validateUuid(filters.excludeRunId).ok) {
      return { ok: false, message: "棚卸し期間の指定が不正です。" };
    }
    payload.excludeRunId = filters.excludeRunId;
  }
  return { ok: true, payload };
}

export function searchFilters(filters) {
  return { ...filters, page: 1 };
}

export function printableAssets(pages) {
  if (!Array.isArray(pages)) {
    return { ok: false, reason: "missing" };
  }
  const items = [];
  const seen = new Set();
  let skipped = 0;
  for (const page of pages) {
    if (!page || !Array.isArray(page.items)) {
      return { ok: false, reason: "invalid" };
    }
    for (const item of page.items) {
      if (!item || !validateUuid(item.assetId).ok || typeof item.assetNo !== "string" || item.assetNo === "" || typeof item.name !== "string" || item.name === "") {
        skipped += 1;
        continue;
      }
      if (seen.has(item.assetId)) {
        continue;
      }
      seen.add(item.assetId);
      items.push({ assetId: item.assetId, assetNo: item.assetNo, name: item.name });
    }
  }
  return { ok: true, items, skipped };
}

export function summarizeAssets(pages) {
  if (!Array.isArray(pages) || pages.length === 0) {
    return { ok: false, reason: "missing" };
  }
  const total = pages[0].total;
  const pageSize = pages[0].pageSize;
  if (!Number.isInteger(total) || total < 0 || !Number.isInteger(pageSize) || pageSize < 1) {
    return { ok: false, reason: "invalid" };
  }
  const expected = total === 0 ? 1 : Math.ceil(total / pageSize);
  if (pages.length !== expected) {
    return { ok: false, reason: "incomplete" };
  }
  const items = [];
  const seen = new Set();
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index];
    if (!page || page.total !== total || page.pageSize !== pageSize || page.page !== index + 1 || !Array.isArray(page.items)) {
      return { ok: false, reason: "inconsistent" };
    }
    if (page.items.length > pageSize) {
      return { ok: false, reason: "invalid" };
    }
    for (const item of page.items) {
      if (!item || typeof item.assetId !== "string" || seen.has(item.assetId)) {
        return { ok: false, reason: "duplicate" };
      }
      if (!Object.prototype.hasOwnProperty.call(CONDITION_LABELS, item.condition)) {
        return { ok: false, reason: "unknown_condition" };
      }
      seen.add(item.assetId);
      items.push(item);
    }
  }
  if (items.length !== total) {
    return { ok: false, reason: "incomplete" };
  }
  const conditions = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  let active = 0;
  let disposed = 0;
  for (const item of items) {
    conditions[item.condition] += 1;
    if (item.lifecycle === "ACTIVE") {
      active += 1;
    }
    if (item.lifecycle === "DISPOSED") {
      disposed += 1;
    }
  }
  return {
    ok: true,
    registered: items.length,
    active,
    disposed,
    conditions,
    plannedDisposal: conditions.F,
  };
}

export async function loadAssetSummary(fetchPage) {
  const first = await fetchPage(1);
  if (!first || first.outcome !== "success" || !first.data) {
    return { ok: false, reason: "fetch_failed" };
  }
  const pageSize = first.data.pageSize;
  const total = first.data.total;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE || !Number.isInteger(total) || total < 0) {
    return { ok: false, reason: "invalid" };
  }
  const pageCount = total === 0 ? 1 : Math.ceil(total / pageSize);
  const pages = [first.data];
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => fetchPage(index + 2)),
  );
  for (const next of rest) {
    if (!next || next.outcome !== "success" || !next.data) {
      return { ok: false, reason: "fetch_failed" };
    }
    pages.push(next.data);
  }
  return summarizeAssets(pages);
}

function sortValue(value) {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value && typeof value === "object") {
    return Object.keys(value).sort().reduce((result, key) => {
      result[key] = sortValue(value[key]);
      return result;
    }, {});
  }
  return value;
}

export function samePayload(left, right) {
  return JSON.stringify(sortValue(left)) === JSON.stringify(sortValue(right));
}

export function resendDecision(mutation, payload) {
  if (!mutation) {
    return { ok: false, code: "NEW_REQUEST" };
  }
  if (mutation.status === "sending") {
    return { ok: false, code: "BUSY" };
  }
  const repair = mutation.status === "error" && mutation.error && mutation.error.code === "REPAIR_REQUIRED";
  if (mutation.status === "unknown" || repair) {
    if (!samePayload(mutation.payload, payload)) {
      return { ok: false, code: "PAYLOAD_CHANGED" };
    }
    return { ok: true, requestId: mutation.requestId };
  }
  return { ok: false, code: "NEW_REQUEST" };
}

export function outcomeMessage(result) {
  if (!result || result.outcome === "unknown") {
    return "通信結果が不明です。入力を変えずに、同じ要求で再送してください。成功としては扱いません。";
  }
  if (result.outcome === "success") {
    return "";
  }
  const code = result.error && result.error.code;
  if (result.error?.blockedByOther) {
    return "別の未完了操作があります。この操作は保存されていません。管理者に連絡してください。";
  }
  const messages = {
    RUN_DELETED: "この要求の期間は削除済みです。必要なら新しい操作で作成してください。",
    UNAUTHENTICATED: "認証期限が切れているか、ログインされていません。再度ログインしてください。",
    FORBIDDEN: "管理者だけが操作できます。",
    VALIDATION_ERROR: "入力内容を確認してください。",
    NOT_FOUND: "対象が見つかりません。",
    VERSION_CONFLICT: "他の更新が先に反映されています。自動では上書きしません。最新の情報を再取得してください。",
    REQUEST_CONFLICT: "同じ要求IDで内容が違います。この入力のまま再送できません。",
    REPAIR_REQUIRED: "未完了の処理があります。復旧が必要です。登録や更新の成功としては扱いません。",
    BUSY: "別の処理が実行中です。時間をおいて、同じ内容で再送してください。",
    LIMIT_EXCEEDED: "上限を超えています。",
    RATE_LIMITED: "ログインが一時的にロックされています。",
    NOT_CONFIGURED: "通知先が未設定です。システム所有者に連絡してください。",
    RUN_NOT_OPEN: "実施中の棚卸しではありません。",
    OUTSIDE_PERIOD: "棚卸し期間の外です。",
    NOT_TARGET: "この棚卸しの対象ではありません。",
    ALREADY_TARGET: "この資産は、すでにこの棚卸しの対象です。",
    DISPOSED: "廃棄済みの資産です。",
    MASTER_HAS_ITEMS: "このカテゴリには品目があるため削除できません。先に品目を削除するか、無効化してください。",
    MASTER_IN_USE: "資産または過去の棚卸し履歴で使われているため削除できません。無効化はできます。",
    RUN_PROTECTED: "開始済みまたは終了済みの棚卸しは削除できません。履歴は残します。",
    RUN_DATES_LOCKED: "確認が始まった期間の日付は変えられません。名前は直せます。",
    CANCELLED: "この操作は取り消されています。同じ要求ではやり直せません。",
    PARTIAL_SAVE: "一部が保存されているため取り消せません。未完了の保存から復旧してください。",
    ALREADY_COMMITTED: "この操作は保存済みです。",
    INTERNAL_ERROR: "処理を完了できませんでした。通信を確認して、もう一度操作してください。",
  };
  return messages[code] || "処理できませんでした。";
}

export function displayUrl(url) {
  const parsed = validatePurchaseUrl(url || "");
  if (!parsed.ok || parsed.value === "") {
    return { kind: "text", text: typeof url === "string" ? url : "" };
  }
  return { kind: "link", href: new URL(parsed.value).href, text: parsed.value };
}

export function formatTimestamp(value) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    return typeof value === "string" ? value : "";
  }
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function parseRoute(hash) {
  const path = String(hash || "").replace(/^#/, "") || "/";
  if (path === "/settings") {
    return { name: "settings" };
  }
  if (path === "/masters") {
    return { name: "masters" };
  }
  if (path === "/inventory") {
    return { name: "inventory" };
  }
  if (path === "/disposal") {
    return { name: "disposal" };
  }
  const inventoryMatch = /^\/inventory\/([^/]+)$/.exec(path);
  if (inventoryMatch) {
    return { name: "inventory", runId: decodeURIComponent(inventoryMatch[1]) };
  }
  if (path === "/assets") {
    return { name: "list" };
  }
  if (path === "/assets/new") {
    return { name: "form", mode: "create" };
  }
  const printMatch = /^\/assets\/([^/]+)\/print$/.exec(path);
  if (printMatch) {
    return { name: "print", assetId: decodeURIComponent(printMatch[1]) };
  }
  const detailMatch = /^\/assets\/([^/]+)$/.exec(path);
  if (detailMatch) {
    return { name: "form", mode: "edit", assetId: decodeURIComponent(detailMatch[1]) };
  }
  return { name: "dashboard" };
}
