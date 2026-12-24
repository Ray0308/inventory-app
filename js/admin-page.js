import { createAuthClient, SESSION_KEY } from "./auth.js";
import { createApiRequest, createRequestId, postApiRequest } from "./api.js";
import { validateNewPassword, validatePasswordChange, validatePinChange } from "./admin-settings.js";
import { readResetHash, resolveConfiguredEndpoint } from "./endpoint-config.js";
import {
  ACQUISITION_LABELS,
  CONDITION_LABELS,
  LIFECYCLE_LABELS,
  LIST_EMPTY,
  LIST_FAILED,
  PAGE_SIZE,
  buildListPayload,
  categoryChoices,
  displayUrl,
  filterItemTypes,
  formatTimestamp,
  itemTypeChoices,
  locationChoices,
  printableAssets,
  locationNeedsDetail,
  masterLabel,
  masterName,
  outcomeMessage,
  parseRoute,
  resendDecision,
  searchFilters,
  validateAssetInput,
} from "./admin-model.js";
import { acceptQrPayload, drawQrCanvas, encodeQr, qrPayloads } from "./qr-code.js";
import {
  clearPending,
  dropPending,
  listPending,
  putPending,
  recoverPending,
  sameUserPayload,
  scopeKey,
} from "./pending-ops.js";

const ATTACHMENT_MIME = {
  PHOTO: "image/jpeg",
  RECEIPT: "application/pdf",
  DISPOSAL_PROOF: "application/pdf",
};

export function setText(node, value) {
  node.textContent = value == null ? "" : String(value);
}

export function renderUrl(anchor, url) {
  const view = displayUrl(url);
  anchor.textContent = view.text;
  anchor.href = view.kind === "link" ? view.href : "";
  if (view.kind === "link") {
    anchor.rel = "noreferrer";
    anchor.target = "_blank";
  }
  return view;
}

export function collectAdminDom(document) {
  const byId = (id) => document.getElementById(id);
  return {
    login: byId("login-view"),
    loginForm: byId("login-form"),
    resetForm: byId("reset-form"),
    searchForm: byId("search-form"),
    assetForm: byId("asset-form"),
    setupMessage: byId("setup-message"),
    adminPassword: byId("admin-password"),
    loginButton: byId("login-button"),
    forgotButton: byId("forgot-button"),
    resetPassword: byId("reset-password"),
    resetConfirm: byId("reset-confirm"),
    resetButton: byId("reset-button"),
    resetBackButton: byId("reset-back-button"),
    resetMessage: byId("reset-message"),
    loginMessage: byId("login-message"),
    app: byId("app-view"),
    navDashboard: byId("nav-dashboard"),
    navAssets: byId("nav-assets"),
    navNew: byId("nav-new"),
    navInventory: byId("nav-inventory"),
    navDisposal: byId("nav-disposal"),
    navSettings: byId("nav-settings"),
    navMasters: byId("nav-masters"),
    logoutButton: byId("logout-button"),
    sessionLabel: byId("session-label"),
    pageTitle: byId("page-title"),
    loading: byId("loading"),
    notice: byId("notice"),
    alert: byId("alert"),
    views: {
      dashboard: byId("view-dashboard"),
      list: byId("view-list"),
      form: byId("view-form"),
      print: byId("view-print"),
      settings: byId("view-settings"),
      masters: byId("view-masters"),
      inventory: byId("view-inventory"),
      disposal: byId("view-disposal"),
    },
    selectionCount: byId("selection-count"),
    printSelectedButton: byId("print-selected-button"),
    printSearchButton: byId("print-search-button"),
    clearSelectionButton: byId("clear-selection-button"),
    printSheet: byId("print-sheet"),
    attachmentPanel: byId("attachment-panel"),
    photoFile: byId("photo-file"),
    photoUpload: byId("photo-upload"),
    photoPreview: byId("photo-preview"),
    pdfFile: byId("pdf-file"),
    pdfUpload: byId("pdf-upload"),
    attachmentList: byId("attachment-list"),
    disposalPlanned: byId("disposal-planned"),
    disposalForm: byId("disposal-form"),
    disposalTarget: byId("disposal-target"),
    disposalDate: byId("disposal-date"),
    disposalMethod: byId("disposal-method"),
    disposalNote: byId("disposal-note"),
    disposalFile: byId("disposal-file"),
    disposalConfirm: byId("disposal-confirm"),
    disposalComplete: byId("disposal-complete"),
    disposalHistory: byId("disposal-history"),
    disposalMessage: byId("disposal-message"),
    inventoryName: byId("inventory-name"),
    inventoryStart: byId("inventory-start"),
    inventoryEnd: byId("inventory-end"),
    inventoryCreate: byId("inventory-create"),
    inventoryRuns: byId("inventory-runs"),
    inventoryDetail: byId("inventory-detail"),
    inventorySummary: byId("inventory-summary"),
    inventoryStartButton: byId("inventory-start-button"),
    inventoryAcknowledge: byId("inventory-acknowledge"),
    inventoryCloseButton: byId("inventory-close-button"),
    inventoryAddTargetPanel: byId("inventory-add-target-panel"),
    inventoryGoListToAdd: byId("inventory-go-list-to-add"),
    inventoryAddAssetNo: byId("inventory-add-asset-no"),
    inventoryAddTargetButton: byId("inventory-add-target-button"),
    addSelectedToInventoryButton: byId("add-selected-to-inventory-button"),
    addToInventoryButton: byId("add-to-inventory-button"),
    inventoryExportButton: byId("inventory-export-button"),
    inventoryEditName: byId("inventory-edit-name"),
    inventoryEditStart: byId("inventory-edit-start"),
    inventoryEditEnd: byId("inventory-edit-end"),
    inventoryUpdateButton: byId("inventory-update-button"),
    inventoryDeleteButton: byId("inventory-delete-button"),
    inventoryUnchecked: byId("inventory-unchecked"),
    inventoryChecked: byId("inventory-checked"),
    inventoryHistory: byId("inventory-history"),
    inventoryMessage: byId("inventory-message"),
    inventoryResend: byId("inventory-resend"),
    inventoryDiscard: byId("inventory-discard"),
    inventoryRefresh: byId("inventory-refresh"),
    inventoryRetry: byId("inventory-retry"),
    inventoryCreatePanel: byId("inventory-create-panel"),
    inventoryUpdated: byId("inventory-updated"),
    inventoryProgress: byId("inventory-progress"),
    dashboardNote: byId("dashboard-note"),
    stats: {
      registered: byId("stat-registered"),
      active: byId("stat-active"),
      A: byId("stat-a"),
      B: byId("stat-b"),
      C: byId("stat-c"),
      D: byId("stat-d"),
      F: byId("stat-f"),
      disposed: byId("stat-disposed"),
    },
    filters: {
      assetNo: byId("filter-asset-no"),
      name: byId("filter-name"),
      categoryId: byId("filter-category"),
      itemTypeId: byId("filter-item-type"),
      locationId: byId("filter-location"),
      condition: byId("filter-condition"),
      lifecycle: byId("filter-lifecycle"),
    },
    searchButton: byId("search-button"),
    filterPanel: byId("filter-panel"),
    filterApplied: byId("filter-applied"),
    untargetedFilterNote: byId("untargeted-filter-note"),
    showUntargetedOnlyButton: byId("show-untargeted-only-button"),
    clearUntargetedFilterButton: byId("clear-untargeted-filter-button"),
    listBody: byId("list-body"),
    listMessage: byId("list-message"),
    bulkResult: byId("bulk-result"),
    pagePrev: byId("page-prev"),
    pageNext: byId("page-next"),
    pageLabel: byId("page-label"),
    readonlyBlock: byId("readonly-block"),
    readonlyAssetNo: byId("readonly-asset-no"),
    readonlyAssetId: byId("readonly-asset-id"),
    readonlyCreated: byId("readonly-created"),
    readonlyLifecycle: byId("readonly-lifecycle"),
    category: byId("field-category"),
    itemType: byId("field-item-type"),
    name: byId("field-name"),
    location: byId("field-location"),
    detailWrap: byId("field-detail-wrap"),
    detail: byId("field-detail"),
    condition: byId("field-condition"),
    acquisition: byId("field-acquisition"),
    date: byId("field-date"),
    month: byId("field-month"),
    unknown: byId("field-unknown"),
    source: byId("field-source"),
    url: byId("field-url"),
    note: byId("field-note"),
    quantity: byId("field-quantity"),
    quantityWrap: byId("field-quantity-wrap"),
    bulkLocation: byId("bulk-location"),
    bulkCondition: byId("bulk-condition"),
    bulkApplyButton: byId("bulk-apply-button"),
    masterEntity: byId("master-entity"),
    masterName: byId("master-name"),
    masterCategory: byId("master-category"),
    masterDetail: byId("master-detail"),
    masterCreateButton: byId("master-create-button"),
    masterMessage: byId("master-message"),
    masterList: byId("master-list"),
    formErrors: byId("form-errors"),
    formResult: byId("form-result"),
    saveButton: byId("save-button"),
    discardButton: byId("discard-button"),
    reloadButton: byId("reload-button"),
    openQrButton: byId("open-qr-button"),
    clearPhotoButton: byId("clear-photo-button"),
    voidAssetButton: byId("void-asset-button"),
    assetOverview: byId("asset-overview"),
    overviewPhoto: byId("overview-photo"),
    overviewPhotoStatus: byId("overview-photo-status"),
    overviewStatus: byId("overview-status"),
    overviewTitle: byId("overview-title"),
    overviewAssetNo: byId("overview-asset-no"),
    overviewCondition: byId("overview-condition"),
    overviewLocation: byId("overview-location"),
    overviewCategory: byId("overview-category"),
    overviewAcquisition: byId("overview-acquisition"),
    overviewAttachments: byId("overview-attachments"),
    qrCanvas: byId("qr-canvas"),
    printAssetNo: byId("print-asset-no"),
    printAssetName: byId("print-asset-name"),
    printMessage: byId("print-message"),
    printButton: byId("print-button"),
    backDetailButton: byId("back-detail-button"),
    currentPassword: byId("current-password"),
    newPassword: byId("new-password"),
    confirmPassword: byId("confirm-password"),
    changePasswordButton: byId("change-password-button"),
    newPin: byId("new-pin"),
    confirmPin: byId("confirm-pin"),
    changePinButton: byId("change-pin-button"),
    revokeButton: byId("revoke-button"),
    settingsEmail: byId("settings-email"),
    operationRefresh: byId("operation-refresh"),
    operationMessage: byId("operation-message"),
    operationList: byId("operation-list"),
    settingsMessage: byId("settings-message"),
  };
}

export function bindAdminPage(dom, options) {
  const createElement = options.createElement || ((tag) => document.createElement(tag));
  const clock = options.clock || (() => Date.now());
  const nextRequestId = options.createRequestId || createRequestId;
  let inventoryRunRows = [];
  let masters = null;
  let asset = null;
  let loadedAssetId = "";
  let bulkNotice = "";
  let progressRequest = null;
  let sharedProgress = null;
  let mode = "create";
  let mutation = null;
  let inventoryMutation = null;
  let selectedRunId = "";
  let activeInventory = null;
  let pendingInventoryAssetIds = [];
  const selectedAssets = new Set();
  const selectedAssetInfo = new Map();
  let disposalAsset = null;
  let disposalInputOwner = "";
  let attachmentOwner = "";
  let overviewPhotoRequest = 0;
  let inventoryLists = null;
  let progressTimer = null;
  let listState = blankFilters();
  let lastListItems = [];
  let listTotal = 0;
  let printAssetId = "";
  let apiEndpoint = "";
  let resetToken = "";
  let viewToken = 0;
  let sessionTimer = null;
  const knownAssets = new Map();
  const screenCache = {
    dashboard: null,
    settings: null,
    lists: new Map(),
    details: new Map(),
    inventory: new Map(),
    disposal: null,
  };

  function beginView() {
    viewToken += 1;
    return viewToken;
  }

  function viewCurrent(token) {
    return token === viewToken;
  }

  function clearFetched() {
    screenCache.dashboard = null;
    sharedProgress = null;
    progressRequest = null;
    screenCache.settings = null;
    screenCache.lists.clear();
    screenCache.details.clear();
    screenCache.inventory.clear();
    screenCache.disposal = null;
    knownAssets.clear();
  }

  function clearSessionTimer() {
    if (sessionTimer) {
      (options.clearTimeout || clearTimeout)(sessionTimer);
      sessionTimer = null;
    }
  }

  function pendingScope() {
    const session = client().currentSession();
    return session && session.token ? scopeKey(session.token) : "";
  }

  function trackedRecords() {
    const scope = pendingScope();
    return scope ? listPending(options.storage, scope, clock()) : [];
  }

  function trackedFor(action, subjectId = "") {
    return trackedRecords().find((record) => record.action === action && (record.subjectId || "") === subjectId
      && (record.status === "sending" || record.status === "unknown" || (record.status === "error" && record.error && record.error.code === "REPAIR_REQUIRED"))) || null;
  }

  function hasUnresolved() {
    return trackedRecords().some((record) => record.status === "unknown" || record.status === "sending" || (record.status === "error" && record.error && record.error.code === "REPAIR_REQUIRED"));
  }

  function rememberTracked(record) {
    if (!putPending(options.storage, record)) return false;
    if (String(record.action).startsWith("inventory.")) {
      inventoryMutation = record;
    }
    if (record.action === "asset.create" || record.action === "asset.update") {
      mutation = record;
    }
    return true;
  }

  function forgetTracked(requestId) {
    const scope = pendingScope();
    if (scope) {
      dropPending(options.storage, scope, requestId);
    }
    if (inventoryMutation && inventoryMutation.requestId === requestId) {
      inventoryMutation = null;
    }
    if (mutation && mutation.requestId === requestId) {
      mutation = null;
    }
  }

  function beginTracked(action, payload, subjectId = "") {
    const existing = trackedFor(action, subjectId);
    const comparable = existing && sameUserPayload(existing.payload, payload) ? existing.payload : payload;
    const decision = resendDecision(existing, comparable);
    if (decision.code === "BUSY" || decision.code === "PAYLOAD_CHANGED") {
      return { ok: false, code: decision.code, existing };
    }
    const requestId = decision.ok ? decision.requestId : nextRequestId();
    const record = {
      scope: pendingScope(),
      requestId,
      action,
      subjectId,
      payload: decision.ok ? existing.payload : payload,
      status: "sending",
      updatedAt: new Date(clock()).toISOString(),
    };
    if (!rememberTracked(record)) return { ok: false, code: "STORAGE_UNAVAILABLE" };
    return { ok: true, requestId, payload: record.payload, record, sessionToken: client().currentSession()?.token };
  }

  function finishTracked(started, result) {
    if (!started.sessionToken || client().currentSession()?.token !== started.sessionToken) return "stale";
    const { record } = started;
    const repair = result.error && result.error.code === "REPAIR_REQUIRED" && !result.error.blockedByOther;
    if (result.outcome === "success") {
      forgetTracked(record.requestId);
      return "success";
    }
    if (result.outcome === "unknown" || repair) {
      rememberTracked({
        ...record,
        status: "unknown",
        updatedAt: new Date(clock()).toISOString(),
      });
      return "unknown";
    }
    forgetTracked(record.requestId);
    return "failed";
  }

  function blockedMessage(started) {
    if (started.code === "STORAGE_UNAVAILABLE") {
      return "端末の保存領域を使えないため未送信です。入力は残っています。管理者に連絡してください。";
    }
    if (started.code === "BUSY") {
      return "この操作の結果を確認しています。終わるまで、別の要求は送りません。";
    }
    return "結果が不明です。入力を元の内容に戻し、同じ内容で再送してください。別の内容には、この要求IDを使いません。";
  }

  function clearAuthenticatedState() {
    clearPending(options.storage);
    if (dom.operationList) replace(dom.operationList);
    blankAssetFields();
    resetDisposalInputs();
    viewToken += 1;
    asset = null;
    printAssetId = "";
    selectedRunId = "";
    activeInventory = null;
    pendingInventoryAssetIds = [];
    disposalAsset = null;
    mutation = null;
    inventoryMutation = null;
    clearFetched();
    syncAddTargetUi();
  }

  function replace(node, ...children) {
    if (typeof node.replaceChildren === "function") {
      node.replaceChildren(...children);
      return;
    }
    node.children = children;
  }

  function option(value, label) {
    const node = createElement("option");
    node.value = value;
    node.textContent = label;
    return node;
  }

  function stopProgressTimer() {
    if (!progressTimer) {
      return;
    }
    clearInterval(progressTimer);
    progressTimer = null;
  }

  function armProgressTimer() {
    if (progressTimer) {
      return;
    }
    progressTimer = setInterval(() => {
      if (!dom.app || dom.app.hidden || !dom.views.dashboard || dom.views.dashboard.hidden) {
        stopProgressTimer();
        return;
      }
      refreshDashboardProgress();
    }, options.progressIntervalMs || 30000);
    if (typeof progressTimer.unref === "function") {
      progressTimer.unref();
    }
  }

  function showOnly(name) {
    for (const [key, view] of Object.entries(dom.views)) {
      if (view) {
        view.hidden = key !== name;
      }
    }
    if (name === "dashboard" && dom.app && !dom.app.hidden) {
      armProgressTimer();
    } else {
      stopProgressTimer();
    }
  }

  function showLogin(message) {
    stopProgressTimer();
    clearSessionTimer();
    dom.app.hidden = true;
    dom.login.hidden = false;
    if (dom.loginForm) {
      dom.loginForm.hidden = false;
    }
    if (dom.resetForm) {
      dom.resetForm.hidden = true;
    }
    showOnly("");
    setText(dom.loginMessage, message);
  }

  function expireSession(message) {
    clearAuthenticatedState();
    options.storage.removeItem(SESSION_KEY);
    showLogin(message || "認証期限が切れています。再度ログインしてください。");
  }

  function scheduleSessionExpiry() {
    clearSessionTimer();
    const session = client().currentSession();
    if (!session || session.role !== "ADMIN") {
      return;
    }
    const expiresAt = Date.parse(session.expiresAt);
    if (!Number.isFinite(expiresAt)) {
      return;
    }
    const delay = expiresAt - clock();
    if (delay <= 0) {
      expireSession();
      return;
    }
    sessionTimer = (options.setTimeout || setTimeout)(() => {
      expireSession();
    }, Math.min(delay, 2147483647));
    if (sessionTimer && typeof sessionTimer.unref === "function") {
      sessionTimer.unref();
    }
  }

  function showShell() {
    const session = client().currentSession();
    dom.login.hidden = true;
    dom.app.hidden = false;
    setText(dom.sessionLabel, session && session.role === "ADMIN"
      ? `ログイン中: 管理者（期限 ${formatTimestamp(session.expiresAt)}）`
      : "");
    scheduleSessionExpiry();
  }

  function client() {
    return createAuthClient({
      endpoint: apiEndpoint,
      storage: options.storage,
      fetchImpl: options.fetchImpl,
      now: clock,
      timeoutMs: 30000,
    });
  }

  function setBusyText(node, text, busy) {
    if (!node) {
      return;
    }
    setText(node, text);
    const parts = String(node.className || "").split(/\s+/).filter((part) => part && part !== "is-loading");
    if (busy) {
      parts.push("is-loading");
    }
    node.className = parts.join(" ");
  }

  function showStatus(label) {
    if (!dom.loading) {
      return;
    }
    dom.loading.hidden = !label;
    setText(dom.loading, label || "");
    if (typeof dom.loading.setAttribute === "function") {
      if (label) {
        dom.loading.setAttribute("aria-busy", "true");
      } else {
        dom.loading.removeAttribute("aria-busy");
      }
    }
  }

  function markBusy(button, busy) {
    if (!button || !button.classList || typeof button.classList.toggle !== "function") {
      return;
    }
    button.classList.toggle("is-busy", busy === true);
    if (typeof button.setAttribute !== "function") {
      return;
    }
    if (busy) {
      button.setAttribute("aria-busy", "true");
    } else {
      button.removeAttribute("aria-busy");
    }
  }

  let busyGeneration = 0;

  function beginBusy(label) {
    const generation = ++busyGeneration;
    showStatus(label || "読み込んでいます。");
    return () => {
      if (generation === busyGeneration) {
        showStatus("");
      }
    };
  }

  function press(button, work, label) {
    if (button && (button.disabled || (button.classList && button.classList.contains("is-busy")))) {
      return Promise.resolve(false);
    }
    const restoreDisabled = button ? button.disabled === true : false;
    if (button) {
      button.disabled = true;
    }
    markBusy(button, true);
    const endBusy = beginBusy(label || "読み込んでいます。");
    let result;
    try {
      result = work();
    } catch (error) {
      markBusy(button, false);
      if (button) {
        button.disabled = restoreDisabled;
      }
      endBusy();
      return Promise.reject(error);
    }
    return Promise.resolve(result).finally(() => {
      markBusy(button, false);
      if (button) {
        button.disabled = restoreDisabled;
      }
      endBusy();
    });
  }

  function askConfirm(message) {
    if (typeof options.confirm === "function") {
      return options.confirm(message) === true;
    }
    if (typeof confirm === "function") {
      return confirm(message) === true;
    }
    return false;
  }

  async function guard(work, button, label, messageNode) {
    if (button && button.disabled) {
      return false;
    }
    const statusText = label || "処理しています。";
    if (button) {
      button.disabled = true;
      markBusy(button, true);
    }
    showStatus(statusText);
    if (messageNode) {
      setText(messageNode, statusText);
    }
    try {
      await work();
      return true;
    } catch {
      const failure = "処理を完了できませんでした。通信を確認して、同じボタンをもう一度押してください。";
      if (messageNode) {
        setText(messageNode, failure);
      } else if (dom.alert) {
        setText(dom.alert, failure);
      }
      return false;
    } finally {
      if (button) {
        button.disabled = false;
        markBusy(button, false);
      }
      if (dom.loading && dom.loading.textContent === statusText) {
        showStatus("");
      }
    }
  }

  async function callApi(action, payload, requestId) {
    const session = client().currentSession();
    if (!session || session.role !== "ADMIN") {
      expireSession("認証期限が切れています。再度ログインしてください。");
      return { outcome: "business_error", error: { code: "UNAUTHENTICATED", retryable: false } };
    }
    const request = createApiRequest({ action, payload, token: session.token, requestId });
    const result = await postApiRequest({
      endpoint: apiEndpoint,
      request,
      fetchImpl: options.fetchImpl,
      timeoutMs: 30000,
    });
    if (result.outcome === "business_error" && result.error
        && (result.error.code === "UNAUTHENTICATED" || result.error.code === "FORBIDDEN")
        && client().currentSession()?.token === session.token) {
      expireSession(outcomeMessage(result));
    }
    return result;
  }

  function go(path) {
    if (options.setHash) {
      options.setHash(path);
    } else if (typeof location !== "undefined") {
      location.hash = path;
    }
    return openRoute(path);
  }

  function blankFilters() {
    return {
      page: 1,
      assetNo: "",
      name: "",
      categoryId: "",
      itemTypeId: "",
      locationId: "",
      condition: "",
      lifecycle: "",
      excludeRunId: "",
    };
  }

  function readFilters() {
    return {
      page: listState.page,
      assetNo: dom.filters.assetNo.value,
      name: dom.filters.name.value,
      categoryId: dom.filters.categoryId.value,
      itemTypeId: dom.filters.itemTypeId.value,
      locationId: dom.filters.locationId.value,
      condition: dom.filters.condition.value,
      lifecycle: dom.filters.lifecycle.value,
      excludeRunId: listState.excludeRunId || "",
    };
  }

  function applyUntargetedFilter(runId, runName) {
    listState = {
      ...blankFilters(),
      page: 1,
      lifecycle: "ACTIVE",
      excludeRunId: runId,
    };
    if (dom.filters.lifecycle) {
      dom.filters.lifecycle.value = "ACTIVE";
    }
    for (const key of ["assetNo", "name", "categoryId", "itemTypeId", "locationId", "condition"]) {
      if (dom.filters[key]) {
        dom.filters[key].value = "";
      }
    }
    screenCache.lists.clear();
    activeInventory = activeInventory || { runId, name: runName || "実施中の棚卸し" };
    syncAddTargetUi();
  }

  function clearUntargetedFilter() {
    listState = { ...listState, excludeRunId: "", page: 1 };
    screenCache.lists.clear();
    syncAddTargetUi();
  }

  function paintUntargetedFilterNote() {
    const filtering = Boolean(listState.excludeRunId && activeInventory);
    if (dom.untargetedFilterNote) {
      dom.untargetedFilterNote.hidden = !filtering;
      setText(
        dom.untargetedFilterNote,
        filtering
          ? `「${activeInventory.name}」の未対象（有効）だけを表示しています。1ページ20件です。`
          : "",
      );
    }
    if (dom.clearUntargetedFilterButton) {
      dom.clearUntargetedFilterButton.hidden = !filtering;
    }
    if (dom.showUntargetedOnlyButton) {
      dom.showUntargetedOnlyButton.hidden = !(activeInventory && !listState.excludeRunId);
      if (activeInventory && !listState.excludeRunId) {
        setText(dom.showUntargetedOnlyButton, `「${activeInventory.name}」の未対象だけ表示`);
      }
    }
  }
  function fillSelect(select, rows, idKey, selected, placeholder) {
    const options = [option("", placeholder)];
    for (const row of rows) {
      options.push(option(row[idKey], masterLabel(row)));
    }
    replace(select, ...options);
    select.value = selected || "";
  }

  function fillPairs(select, pairs, selected, placeholder) {
    const options = [option("", placeholder)];
    for (const [value, label] of pairs) {
      options.push(option(value, label));
    }
    replace(select, ...options);
    select.value = selected || "";
  }

  function refreshFilterMasters() {
    if (!masters) {
      return;
    }
    fillSelect(dom.filters.categoryId, categoryChoices(masters.categories, "", true), "categoryId", dom.filters.categoryId.value, "すべて");
    fillSelect(dom.filters.itemTypeId, filterItemTypes(masters.itemTypes, dom.filters.categoryId.value), "itemTypeId", dom.filters.itemTypeId.value, "すべて");
    fillSelect(dom.filters.locationId, locationChoices(masters.locations, "", true), "locationId", dom.filters.locationId.value, "すべて");
    fillPairs(dom.filters.condition, Object.entries(CONDITION_LABELS), dom.filters.condition.value, "すべて");
    fillPairs(dom.filters.lifecycle, Object.entries(LIFECYCLE_LABELS), dom.filters.lifecycle.value, "すべて");
    if (dom.bulkLocation) {
      fillSelect(dom.bulkLocation, locationChoices(masters.locations, "", true), "locationId", dom.bulkLocation.value, "変更しない");
    }
    if (dom.bulkCondition) {
      fillPairs(dom.bulkCondition, Object.entries(CONDITION_LABELS), dom.bulkCondition.value, "変更しない");
    }
  }

  function refreshFormMasters(selected) {
    if (!masters) {
      return;
    }
    const choice = selected || {};
    const categoryId = choice.categoryId !== undefined ? choice.categoryId : dom.category.value;
    const itemTypeId = choice.itemTypeId !== undefined ? choice.itemTypeId : dom.itemType.value;
    const locationId = choice.locationId !== undefined ? choice.locationId : dom.location.value;
    const condition = choice.condition !== undefined ? choice.condition : dom.condition.value;
    const acquisition = choice.acquisitionType !== undefined ? choice.acquisitionType : dom.acquisition.value;
    const currentCategory = asset && mode === "edit" ? asset.categoryId : "";
    const currentLocation = asset && mode === "edit" ? asset.locationId : "";
    fillSelect(dom.category, categoryChoices(masters.categories, currentCategory, false), "categoryId", categoryId, "選択してください");
    fillSelect(
      dom.itemType,
      itemTypeChoices(masters.itemTypes, categoryId, itemTypeId),
      "itemTypeId",
      itemTypeId,
      "選択してください",
    );
    fillSelect(dom.location, locationChoices(masters.locations, currentLocation, false), "locationId", locationId, "選択してください");
    fillPairs(dom.condition, Object.entries(CONDITION_LABELS), condition, "選択してください");
    fillPairs(dom.acquisition, Object.entries(ACQUISITION_LABELS), acquisition, "選択してください");
    const needs = locationNeedsDetail(masters.locations, locationId);
    const keepDetail = mode === "edit" && asset && asset.locationDetail && locationId === asset.locationId;
    dom.detailWrap.hidden = !(needs || keepDetail);
    dom.detail.required = needs;
  }

  function readInput() {
    return {
      categoryId: dom.category.value,
      itemTypeId: dom.itemType.value,
      name: dom.name.value,
      locationId: dom.location.value,
      locationDetail: dom.detailWrap.hidden ? "" : dom.detail.value,
      condition: dom.condition.value,
      acquisitionType: dom.acquisition.value,
      acquisitionDate: dom.date.value,
      acquisitionMonth: dom.month.value,
      monthUnknown: dom.unknown.checked === true,
      source: dom.source.value,
      purchaseUrl: dom.url.value,
      note: dom.note.value,
    };
  }

  function showErrors(errors) {
    const items = Object.values(errors || {}).map((message) => {
      const item = createElement("li");
      setText(item, message);
      return item;
    });
    replace(dom.formErrors, ...items);
  }

  function refreshMutationButtons() {
    const code = mutation && mutation.error ? mutation.error.code : "";
    const pending = mutation && (mutation.status === "unknown" || code === "REPAIR_REQUIRED");
    dom.discardButton.hidden = !pending;
    dom.reloadButton.hidden = code !== "VERSION_CONFLICT";
    setText(dom.saveButton, pending ? "同じ内容で再送" : (mode === "create" ? "登録する" : "更新する"));
  }

  async function ensureMasters() {
    if (masters) {
      return true;
    }
    const result = await callApi("master.list", {});
    if (result.outcome !== "success" || !result.data) {
      setText(dom.alert, "マスタを取得できませんでした。");
      return false;
    }
    masters = result.data;
    return true;
  }

  function rememberActiveInventory(progressData) {
    const active = progressData && progressData.active && progressData.active.run
      ? progressData.active
      : null;
    activeInventory = active && active.run && active.run.runId
      ? { runId: active.run.runId, name: active.run.name || "実施中の棚卸し" }
      : null;
    syncAddTargetUi();
  }

  function syncAddTargetUi() {
    const label = activeInventory
      ? `「${activeInventory.name}」の対象に追加`
      : "いまの棚卸しの対象に追加";
    if (dom.addSelectedToInventoryButton) {
      dom.addSelectedToInventoryButton.hidden = !activeInventory;
      setText(dom.addSelectedToInventoryButton, activeInventory
        ? `選択を「${activeInventory.name}」の対象に追加`
        : "選択をいまの棚卸し対象に追加");
    }
    if (dom.addToInventoryButton) {
      const canAdd = Boolean(activeInventory && mode === "edit" && asset && asset.lifecycle === "ACTIVE");
      dom.addToInventoryButton.hidden = !canAdd;
      setText(dom.addToInventoryButton, canAdd ? label : "いまの棚卸しの対象に追加");
    }
    paintUntargetedFilterNote();
  }

  function requestProgress() {
    if (progressRequest) return progressRequest;
    const pending = callApi("inventory.progress", {}).then(result => {
      if (progressRequest === pending) {
        sharedProgress = result.outcome === "success" ? result.data : null;
        if (sharedProgress && screenCache.dashboard) {
          screenCache.dashboard.progress = result;
          screenCache.dashboard.progressAt = new Date(clock()).toISOString();
        }
      }
      return result;
    }).finally(() => {
      if (progressRequest === pending) progressRequest = null;
    });
    progressRequest = pending;
    return pending;
  }

  async function ensureActiveInventory() {
    const token = viewToken;
    if (sharedProgress) rememberActiveInventory(sharedProgress);
    const result = await requestProgress();
    if (!viewCurrent(token)) return;
    if (result.outcome === "success" && result.data) {
      rememberActiveInventory(result.data);
    } else {
      activeInventory = null;
      syncAddTargetUi();
    }
  }

  async function addAssetsToActiveInventory(assetIds, statusNode) {
    if (!activeInventory) {
      setText(statusNode, "実施中の棚卸しがありません。先に棚卸しを開始してください。");
      return false;
    }
    const ids = [...new Set((assetIds || []).filter(Boolean))];
    if (ids.length === 0) {
      setText(statusNode, "追加する資産がありません。");
      return false;
    }
    let added = 0;
    let already = 0;
    const failed = [];
    const result = await callApi("inventory.addTargets", {
      runId: activeInventory.runId,
      assetIds: ids,
    });
    if (result.outcome === "unknown") {
      setText(statusNode, "通信結果が不明です。同じ資産でもう一度追加してください。成功としては扱いません。");
      return false;
    }
    if (result.outcome !== "success") {
      setText(statusNode, outcomeMessage(result));
      return false;
    }
    const itemMessages = {
      NOT_FOUND: "資産が見つかりません。",
      DISPOSED: "廃棄済みのため追加できません。",
    };
    for (const item of (result.data && result.data.results) || []) {
      if (item.status === "ADDED") {
        added += 1;
      } else if (item.status === "ALREADY_TARGET") {
        already += 1;
      } else {
        const known = rememberedAsset(item.assetId);
        const assetNo = item.assetNo || (known && known.assetNo) || "番号不明";
        failed.push(`${assetNo} ${itemMessages[item.status] || "追加できませんでした。"}`);
      }
    }
    const parts = [];
    if (added) {
      parts.push(`${added}件を「${activeInventory.name}」の対象に追加しました`);
    }
    if (already) {
      parts.push(`すでに対象だった資産 ${already}件`);
    }
    if (failed.length) {
      parts.push(`失敗 ${failed.length}件（${failed.join("、")}）`);
    }
    setText(statusNode, parts.join("。") + "。");
    pendingInventoryAssetIds = [];
    return failed.length === 0;
  }

  function paintDashboard(summary, progress, progressAt) {
    const active = progress.outcome === "success" && progress.data ? progress.data.active : null;
    if (progress.outcome === "success" && progress.data) {
      rememberActiveInventory(progress.data);
    }
    const fetched = progressAt ? ` 取得 ${formatTimestamp(progressAt)}` : "";
    if (progress.outcome === "pending") {
      setBusyText(dom.dashboardNote, "件数は出ました。棚卸しの進捗を取得しています。", true);
      if (dom.inventoryProgress) {
        setText(dom.inventoryProgress, "");
      }
    } else if (!active) {
      setBusyText(dom.dashboardNote, progress.outcome === "success" ? `実施中の棚卸しはありません。${fetched}` : "棚卸し進捗を取得できません。", false);
      if (dom.inventoryProgress) {
        setText(dom.inventoryProgress, "");
      }
    } else if (active.targetCount === 0 || active.progressRate == null) {
      if (dom.inventoryProgress) setText(dom.inventoryProgress, "");
      setBusyText(dom.dashboardNote, `実施中の棚卸し「${active.run.name}」は対象がありません。${fetched}`, false);
    } else {
      setBusyText(dom.dashboardNote, `実施中の棚卸し「${active.run.name}」${fetched}`, false);
      if (dom.inventoryProgress) {
        setText(dom.inventoryProgress, `対象${active.targetCount} 確認済み${active.checkedCount} 未確認${active.uncheckedCount} 進捗${active.progressRate}%`);
      }
    }
    setText(dom.stats.registered, summary.registered);
    setText(dom.stats.active, summary.active ?? "—");
    if (dom.stats.disposed) {
      setText(dom.stats.disposed, summary.disposed ?? "—");
    }
    for (const key of ["A", "B", "C", "D", "F"]) {
      setText(dom.stats[key], summary.conditions[key] ?? "—");
    }
  }

  function dashboardSummaryFromList(result) {
    const blank = {
      registered: "",
      active: "—",
      disposed: "—",
      conditions: { A: "—", B: "—", C: "—", D: "—", F: "—" },
    };
    if (result.outcome !== "success" || !result.data || typeof result.data.total !== "number") {
      return blank;
    }
    const summary = result.data.summary;
    if (!summary || !summary.conditions) {
      return {
        registered: result.data.total,
        active: "—",
        disposed: "—",
        conditions: { A: "—", B: "—", C: "—", D: "—", F: "—" },
      };
    }
    return {
      registered: result.data.total,
      active: summary.active,
      disposed: summary.disposed,
      conditions: {
        A: summary.conditions.A,
        B: summary.conditions.B,
        C: summary.conditions.C,
        D: summary.conditions.D,
        F: summary.conditions.F,
      },
    };
  }

  async function openDashboard() {
    const token = beginView();
    showOnly("dashboard");
    setText(dom.pageTitle, "ダッシュボード");
    if (screenCache.dashboard && screenCache.dashboard.summary) {
      paintDashboard(screenCache.dashboard.summary, screenCache.dashboard.progress, screenCache.dashboard.progressAt);
      if (progressRequest) void refreshDashboardProgress();
      return;
    }
    setBusyText(dom.dashboardNote, "読み込んでいます。", true);
    showStatus("読み込んでいます。");
    const countPromise = callApi("asset.list", { page: 1, pageSize: 1 });
    const progressPromise = requestProgress();
    const count = await countPromise;
    if (!viewCurrent(token)) {
      if (dom.loading && dom.loading.textContent === "読み込んでいます。") {
        showStatus("");
      }
      return;
    }
    const summary = dashboardSummaryFromList(count);
    paintDashboard(summary, { outcome: "pending" }, "");
    showStatus("棚卸しの進捗を取得しています。");
    const progress = await progressPromise;
    if (dom.loading && dom.loading.textContent === "棚卸しの進捗を取得しています。") {
      showStatus("");
    }
    if (!viewCurrent(token)) {
      return;
    }
    const progressAt = progress.outcome === "success" ? new Date(clock()).toISOString() : "";
    screenCache.dashboard = { summary, progress, progressAt };
    paintDashboard(summary, progress, progressAt);
  }

  async function refreshDashboardProgress() {
    if (!screenCache.dashboard || !screenCache.dashboard.summary) {
      return;
    }
    if (!dom.views.dashboard || dom.views.dashboard.hidden) {
      return;
    }
    const token = viewToken;
    const progress = await requestProgress();
    if (!viewCurrent(token) || !screenCache.dashboard || !dom.views.dashboard || dom.views.dashboard.hidden) {
      return;
    }
    if (progress.outcome !== "success") {
      return;
    }
    const progressAt = new Date(clock()).toISOString();
    screenCache.dashboard = { summary: screenCache.dashboard.summary, progress, progressAt };
    paintDashboard(screenCache.dashboard.summary, progress, progressAt);
  }

  function selectedLabel(select, value) {
    if (!value) {
      return "";
    }
    const children = select && select.children ? select.children : [];
    for (const child of children) {
      if (child.value === value && child.textContent) {
        return child.textContent;
      }
    }
    return value;
  }

  function paintFilterApplied() {
    if (!dom.filterApplied) {
      return;
    }
    const parts = [];
    if (listState.excludeRunId && activeInventory) {
      parts.push(`未対象「${activeInventory.name}」`);
    }
    if (listState.assetNo) {
      parts.push(`資産番号 ${listState.assetNo}`);
    }
    if (listState.name) {
      parts.push(`資産名 ${listState.name}`);
    }
    const category = selectedLabel(dom.filters.categoryId, listState.categoryId);
    const itemType = selectedLabel(dom.filters.itemTypeId, listState.itemTypeId);
    const location = selectedLabel(dom.filters.locationId, listState.locationId);
    const condition = selectedLabel(dom.filters.condition, listState.condition);
    const lifecycle = selectedLabel(dom.filters.lifecycle, listState.lifecycle);
    if (category) {
      parts.push(`カテゴリ ${category}`);
    }
    if (itemType) {
      parts.push(`品目区分 ${itemType}`);
    }
    if (location) {
      parts.push(`保管場所 ${location}`);
    }
    if (condition) {
      parts.push(`状態 ${condition}`);
    }
    if (lifecycle) {
      parts.push(`ライフサイクル ${lifecycle}`);
    }
    setText(dom.filterApplied, parts.length ? `適用中: ${parts.join("、")}` : "適用中の検索条件はありません。");
  }

  function renderList(data) {
    listTotal = data.total;
    paintFilterApplied();
    paintUntargetedFilterNote();
    if (dom.bulkResult) {
      setText(dom.bulkResult, bulkNotice);
    }
    setBusyText(dom.listMessage, dom.bulkResult ? (data.total === 0 ? LIST_EMPTY : "") : (bulkNotice || (data.total === 0 ? LIST_EMPTY : "")), false);
    const rows = data.items.map((item) => {
      knownAssets.set(item.assetId, item);
      if (selectedAssets.has(item.assetId)) {
        selectedAssetInfo.set(item.assetId, { assetNo: item.assetNo, version: item.version });
      }
      const row = createElement("tr");
      const values = [
        item.assetNo,
        item.name,
        masterName(masters.categories, "categoryId", item.categoryId),
        masterName(masters.itemTypes, "itemTypeId", item.itemTypeId),
        masterName(masters.locations, "locationId", item.locationId),
        CONDITION_LABELS[item.condition] || item.condition,
        LIFECYCLE_LABELS[item.lifecycle] || item.lifecycle,
        formatTimestamp(item.updatedAt),
      ];
      for (const value of values) {
        const cell = createElement("td");
        setText(cell, value);
        row.appendChild(cell);
      }
      const action = createElement("td");
      action.className = "no-print";
      const button = createElement("button");
      button.type = "button";
      setText(button, "詳細");
      button.addEventListener("click", () => press(button, () => go(`/assets/${item.assetId}`), "資産を読み込んでいます。"));
      action.appendChild(button);
      if (activeInventory && item.lifecycle === "ACTIVE") {
        const addButton = createElement("button");
        addButton.type = "button";
        setText(addButton, "対象に追加");
        addButton.addEventListener("click", () => guard(
          () => addAssetsToActiveInventory([item.assetId], dom.bulkResult || dom.listMessage),
          addButton,
          "対象に追加しています。",
          dom.bulkResult || dom.listMessage,
        ));
        action.appendChild(addButton);
      }
      const box = createElement("input");
      box.type = "checkbox";
      box.checked = selectedAssets.has(item.assetId);
      box.addEventListener("change", () => {
        if (box.checked) {
          selectedAssets.add(item.assetId);
          selectedAssetInfo.set(item.assetId, { assetNo: item.assetNo, version: item.version });
        } else {
          selectedAssets.delete(item.assetId);
          selectedAssetInfo.delete(item.assetId);
        }
        if (dom.selectionCount) {
          setText(dom.selectionCount, `${selectedAssets.size}件選択`);
        }
      });
      action.appendChild(box);
      row.appendChild(action);
      return row;
    });
    lastListItems = data.items || [];
    replace(dom.listBody, ...rows);
    const pages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));
    setText(dom.pageLabel, `${data.page} / ${pages}（全${data.total}件）`);
    dom.pagePrev.disabled = data.page <= 1;
    dom.pageNext.disabled = data.page >= pages;
  }

  async function openList() {
    const token = beginView();
    showOnly("list");
    setText(dom.pageTitle, "資産一覧");
    if (!await ensureMasters()) {
      if (viewCurrent(token)) {
        setBusyText(dom.listMessage, "マスタを取得できないため、一覧を表示しません。", false);
      }
      return;
    }
    if (!viewCurrent(token)) {
      return;
    }
    refreshFilterMasters();
    const built = buildListPayload(listState);
    if (!built.ok) {
      setText(dom.listMessage, built.message);
      replace(dom.listBody);
      return;
    }
    const key = JSON.stringify(built.payload);
    const cached = screenCache.lists.get(key);
    if (cached) {
      renderList(cached);
      void ensureActiveInventory().catch(() => {
        if (viewCurrent(token)) rememberActiveInventory(null);
      });
      return;
    }
    setBusyText(dom.listMessage, "読み込んでいます。", true);
    showStatus("読み込んでいます。");
    const [result] = await Promise.all([
      callApi("asset.list", built.payload),
      ensureActiveInventory(),
    ]);
    if (dom.loading && dom.loading.textContent === "読み込んでいます。") {
      showStatus("");
    }
    if (!viewCurrent(token)) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setBusyText(dom.listMessage, LIST_FAILED, false);
      replace(dom.listBody);
      return;
    }
    screenCache.lists.set(key, result.data);
    renderList(result.data);
  }

  function fillForm(record) {
    asset = record;
    dom.readonlyBlock.hidden = !record;
    if (dom.quantityWrap) {
      dom.quantityWrap.hidden = !!record;
    }
    if (record) {
      setText(dom.readonlyAssetNo, record.assetNo);
      setText(dom.readonlyAssetId, record.assetId);
      setText(dom.readonlyCreated, formatTimestamp(record.createdAt));
      setText(dom.readonlyLifecycle, LIFECYCLE_LABELS[record.lifecycle] || record.lifecycle);
      dom.category.value = record.categoryId;
      dom.itemType.value = record.itemTypeId;
      dom.name.value = record.name;
      dom.location.value = record.locationId;
      dom.detail.value = record.locationDetail || "";
      dom.condition.value = record.condition;
      dom.acquisition.value = record.acquisitionType;
      dom.date.value = record.acquisitionDate || "";
      dom.month.value = record.acquisitionMonth || "";
      dom.unknown.checked = record.acquisitionDate === "" && record.acquisitionMonth === "";
      dom.source.value = record.source || "";
      dom.url.value = record.purchaseUrl || "";
      dom.note.value = record.note || "";
    }
    dom.date.disabled = dom.unknown.checked === true;
    dom.month.disabled = dom.unknown.checked === true;
    refreshFormMasters(record ? {
      categoryId: record.categoryId,
      itemTypeId: record.itemTypeId,
      locationId: record.locationId,
      condition: record.condition,
      acquisitionType: record.acquisitionType,
    } : undefined);
    const view = displayUrl(dom.url.value);
    dom.url.dataset.safeHref = view.kind === "link" ? view.href : "";
  }

  function acquisitionSummary(record) {
    const label = ACQUISITION_LABELS[record.acquisitionType] || record.acquisitionType || "未設定";
    const date = record.acquisitionDate || record.acquisitionMonth || "時期不明";
    return `${label} / ${date}`;
  }

  function attachmentSummary(items) {
    const active = items.filter((item) => item.lifecycle === "ACTIVE");
    const photos = active.filter((item) => item.kind === "PHOTO").length;
    const pdfs = active.filter((item) => item.kind !== "PHOTO").length;
    return `写真 ${photos}件 / 書類 ${pdfs}件`;
  }

  function resetOverviewPhoto(message) {
    overviewPhotoRequest += 1;
    if (dom.overviewPhoto) {
      dom.overviewPhoto.removeAttribute("src");
      dom.overviewPhoto.hidden = true;
    }
    setText(dom.overviewPhotoStatus, message || "写真なし");
  }

  async function loadOverviewPhoto(item, assetId) {
    if (!item || !dom.overviewPhoto) {
      resetOverviewPhoto("写真なし");
      return;
    }
    const request = overviewPhotoRequest + 1;
    overviewPhotoRequest = request;
    setText(dom.overviewPhotoStatus, "写真を読み込んでいます。");
    dom.overviewPhoto.hidden = true;
    const token = viewToken;
    const result = await callApi("attachment.read", { attachmentId: item.attachmentId });
    if (request !== overviewPhotoRequest || token !== viewToken || !asset || asset.assetId !== assetId) {
      return;
    }
    if (result.outcome !== "success" || !result.data || result.data.mimeType !== ATTACHMENT_MIME.PHOTO) {
      resetOverviewPhoto("写真を表示できません。添付一覧から開き直してください。");
      return;
    }
    dom.overviewPhoto.src = `data:${ATTACHMENT_MIME.PHOTO};base64,${result.data.contentBase64}`;
    dom.overviewPhoto.hidden = false;
    setText(dom.overviewPhotoStatus, "登録済み写真");
  }

  function renderAssetOverview(record, attachments) {
    if (!dom.assetOverview) {
      return;
    }
    if (!record) {
      dom.assetOverview.hidden = true;
      resetOverviewPhoto("写真なし");
      return;
    }
    dom.assetOverview.hidden = false;
    setText(dom.overviewStatus, LIFECYCLE_LABELS[record.lifecycle] || record.lifecycle);
    setText(dom.overviewTitle, record.name || "名称未設定");
    setText(dom.overviewAssetNo, record.assetNo);
    setText(dom.overviewCondition, CONDITION_LABELS[record.condition] || record.condition || "未設定");
    const location = masterName(masters.locations, "locationId", record.locationId) || record.locationId || "未設定";
    setText(dom.overviewLocation, record.locationDetail ? `${location} / ${record.locationDetail}` : location);
    const category = masterName(masters.categories, "categoryId", record.categoryId) || record.categoryId || "未設定";
    const itemType = masterName(masters.itemTypes, "itemTypeId", record.itemTypeId) || record.itemTypeId || "";
    setText(dom.overviewCategory, itemType ? `${category} / ${itemType}` : category);
    setText(dom.overviewAcquisition, acquisitionSummary(record));
    setText(dom.overviewAttachments, attachmentSummary(attachments));
    const activePhoto = attachments.find((item) => item.kind === "PHOTO" && item.lifecycle === "ACTIVE"
      && (!record.photoAttachmentId || item.attachmentId === record.photoAttachmentId));
    if (activePhoto) {
      loadOverviewPhoto(activePhoto, record.assetId);
    } else {
      resetOverviewPhoto("写真なし");
    }
  }

  function clearFileInput(input) {
    if (!input) {
      return;
    }
    input.value = "";
    input.files = null;
  }

  function blankAssetFields() {
    for (const field of [dom.name, dom.detail, dom.date, dom.month, dom.source, dom.url, dom.note]) {
      if (field) {
        field.value = "";
      }
    }
    if (dom.unknown) {
      dom.unknown.checked = false;
    }
    clearFileInput(dom.photoFile);
    clearFileInput(dom.pdfFile);
    if (dom.photoFile) {
      dom.photoFile.disabled = true;
    }
    if (dom.pdfFile) {
      dom.pdfFile.disabled = true;
    }
    if (dom.photoPreview) {
      dom.photoPreview.removeAttribute("src");
      dom.photoPreview.hidden = true;
    }
    renderAssetOverview(null, []);
    attachmentOwner = "";
    setText(dom.readonlyAssetNo, "");
    setText(dom.readonlyAssetId, "");
    setText(dom.readonlyCreated, "");
    setText(dom.readonlyLifecycle, "");
  }

  function resetDisposalInputs() {
    disposalInputOwner = "";
    if (dom.disposalDate) {
      dom.disposalDate.value = "";
    }
    if (dom.disposalMethod) {
      dom.disposalMethod.value = "";
    }
    if (dom.disposalNote) {
      dom.disposalNote.value = "";
    }
    if (dom.disposalConfirm) {
      dom.disposalConfirm.checked = false;
    }
    clearFileInput(dom.disposalFile);
    setText(dom.disposalTarget, "");
  }

  function clearForm() {
    asset = null;
    if (!trackedFor("asset.create")) {
      mutation = null;
    }
    for (const field of [dom.category, dom.itemType, dom.name, dom.location, dom.detail, dom.condition, dom.acquisition, dom.date, dom.month, dom.source, dom.url, dom.note]) {
      field.value = "";
    }
    dom.unknown.checked = false;
    dom.date.disabled = false;
    dom.month.disabled = false;
    dom.readonlyBlock.hidden = true;
    renderAssetOverview(null, []);
    dom.openQrButton.hidden = true;
    if (dom.quantityWrap) {
      dom.quantityWrap.hidden = false;
    }
    if (dom.quantity) {
      dom.quantity.value = "1";
    }
    setText(dom.formResult, "");
    showErrors({});
    refreshFormMasters();
    refreshMutationButtons();
  }

  async function openCreate() {
    const token = beginView();
    mode = "create";
    showOnly("form");
    setText(dom.pageTitle, "資産の新規登録");
    if (!await ensureMasters()) {
      return;
    }
    if (!viewCurrent(token)) {
      return;
    }
    await ensureActiveInventory();
    if (!viewCurrent(token)) {
      return;
    }
    clearForm();
    restoreAssetCreate();
    syncAddTargetUi();
  }

  function restoreAssetCreate() {
    const pending = trackedFor("asset.create");
    if (!pending || !pending.payload) {
      return;
    }
    const payload = pending.payload;
    mutation = pending;
    dom.category.value = payload.categoryId || "";
    refreshFormMasters({ itemTypeId: payload.itemTypeId || "" });
    dom.name.value = payload.name || "";
    dom.location.value = payload.locationId || "";
    refreshFormMasters();
    if (payload.locationDetail) {
      dom.detailWrap.hidden = false;
      dom.detail.value = payload.locationDetail;
    }
    dom.condition.value = payload.condition || "";
    dom.acquisition.value = payload.acquisitionType || "";
    dom.unknown.checked = payload.acquisitionDate === "" && payload.acquisitionMonth === "";
    dom.date.value = payload.acquisitionDate || "";
    dom.month.value = payload.acquisitionMonth || "";
    dom.date.disabled = dom.unknown.checked === true;
    dom.month.disabled = dom.unknown.checked === true;
    dom.source.value = payload.source || "";
    dom.url.value = payload.purchaseUrl || "";
    dom.note.value = payload.note || "";
    if (dom.quantity && payload.quantity) {
      dom.quantity.value = String(payload.quantity);
    }
    refreshMutationButtons();
    setText(dom.alert, "結果が不明です。表示している内容のまま、同じ要求で再送してください。");
  }

  function editsMatch(assetId) {
    return mode !== "edit" || (asset && loadedAssetId && asset.assetId === loadedAssetId && asset.assetId === assetId);
  }

  function showAssetDetail(data) {
    if (!data || !data.asset || data.asset.assetId !== loadedAssetId) {
      return;
    }
    const pendingUpdate = trackedFor("asset.update", data.asset.assetId);
    mutation = pendingUpdate;
    fillForm(data.asset);
    if (pendingUpdate && pendingUpdate.payload) {
      dom.name.value = pendingUpdate.payload.name || dom.name.value;
      dom.note.value = pendingUpdate.payload.note || "";
      dom.condition.value = pendingUpdate.payload.condition || dom.condition.value;
      refreshMutationButtons();
      setText(dom.alert, "結果が不明です。表示している内容のまま、同じ要求で再送してください。版の番号が変わっていても、元の要求を照合します。");
    }
    if (dom.attachmentPanel) {
      dom.attachmentPanel.hidden = false;
      renderAttachments(data.attachments || []);
    }
    renderAssetOverview(data.asset, data.attachments || []);
    if (data.asset.lifecycle === "DISPOSED") {
      dom.saveButton.disabled = true;
      setText(dom.formResult, "廃棄済みの資産は編集できません。");
    } else if (dom.saveButton) {
      dom.saveButton.disabled = false;
    }
    if (dom.photoUpload) {
      dom.photoUpload.disabled = data.asset.lifecycle === "DISPOSED";
    }
    if (dom.pdfUpload) {
      dom.pdfUpload.disabled = data.asset.lifecycle === "DISPOSED";
    }
    if (dom.photoFile) {
      dom.photoFile.disabled = data.asset.lifecycle === "DISPOSED";
    }
    if (dom.pdfFile) {
      dom.pdfFile.disabled = data.asset.lifecycle === "DISPOSED";
    }
    clearFileInput(dom.photoFile);
    clearFileInput(dom.pdfFile);
    if (dom.clearPhotoButton) {
      dom.clearPhotoButton.hidden = data.asset.lifecycle !== "ACTIVE" || !data.asset.photoAttachmentId;
    }
    if (dom.voidAssetButton) {
      dom.voidAssetButton.hidden = data.asset.lifecycle !== "ACTIVE";
    }
    attachmentOwner = data.asset.assetId;
    dom.openQrButton.hidden = false;
    setText(dom.formResult, "");
    showErrors({});
    refreshMutationButtons();
    syncAddTargetUi();
  }

  async function openEdit(assetId) {
    const token = beginView();
    mode = "edit";
    loadedAssetId = "";
    asset = null;
    blankAssetFields();
    if (dom.saveButton) {
      dom.saveButton.disabled = true;
    }
    if (dom.photoUpload) {
      dom.photoUpload.disabled = true;
    }
    if (dom.pdfUpload) {
      dom.pdfUpload.disabled = true;
    }
    showOnly("form");
    setText(dom.pageTitle, "資産の詳細");
    setText(dom.formResult, "資産を読み込んでいます。取得が終わるまで更新、添付、廃棄はできません。");
    if (!await ensureMasters()) {
      return;
    }
    if (!viewCurrent(token)) {
      return;
    }
    await ensureActiveInventory();
    if (!viewCurrent(token)) {
      return;
    }
    const cached = screenCache.details.get(assetId);
    if (cached && cached.asset && cached.asset.assetId === assetId) {
      loadedAssetId = assetId;
      showAssetDetail(cached);
      return;
    }
    const result = await callApi("asset.detail", { assetId });
    if (!viewCurrent(token)) {
      return;
    }
    if (result.outcome !== "success" || !result.data || !result.data.asset || result.data.asset.assetId !== assetId) {
      setText(dom.formResult, outcomeMessage(result) || "資産が見つかりません。画面は更新していません。");
      return;
    }
    screenCache.details.set(assetId, result.data);
    knownAssets.set(assetId, result.data.asset);
    loadedAssetId = assetId;
    showAssetDetail(result.data);
  }

  function paintQrLabel(record) {
    const accepted = acceptQrPayload(record.assetId, `INV1:${record.assetId}`);
    if (!accepted.ok) {
      setText(dom.printMessage, "QRの内容が内部IDと一致しないため、表示しません。");
      return false;
    }
    try {
      const matrix = encodeQr(options.qrcode || globalThis.qrcode, accepted.value);
      drawQrCanvas(dom.qrCanvas, matrix);
    } catch {
      setText(dom.printMessage, "QRを描画できません。");
      return false;
    }
    setText(dom.printAssetNo, record.assetNo);
    setText(dom.printAssetName, record.name);
    setText(dom.printMessage, "");
    return true;
  }

  async function openPrint(assetId) {
    const token = beginView();
    printAssetId = assetId;
    replace(dom.printSheet);
    const single = singleLabel();
    if (single) {
      single.hidden = false;
    }
    showOnly("print");
    setText(dom.pageTitle, "QRラベル");
    const local = (asset && asset.assetId === assetId ? asset : null) || knownAssets.get(assetId);
    if (local) {
      paintQrLabel(local);
      return;
    }
    setText(dom.printAssetNo, "");
    setText(dom.printAssetName, "");
    setText(dom.printMessage, "読み込んでいます。");
    const result = await callApi("asset.detail", { assetId });
    if (!viewCurrent(token)) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.printMessage, outcomeMessage(result) || "QRを表示できません。");
      return;
    }
    knownAssets.set(assetId, result.data.asset);
    paintQrLabel(result.data.asset);
  }

  async function showOperations(message) {
    const token = viewToken;
    const result = await callApi("operation.status", {});
    if (!viewCurrent(token)) return;
    if (result.outcome !== "success") {
      setText(dom.operationMessage, outcomeMessage(result));
      return;
    }
    const items = result.data.items || [];
    const labels = {
      VERIFY_SAVED_PLAN: "保存計画を照合",
      VERIFY_STORED_FILE: "保存済みファイルを照合",
      ORIGINAL_FILE_REQUIRED: "保存時と同じファイルが必要",
      MANUAL_REVIEW: "手動確認が必要",
    };
    replace(dom.operationList, ...items.map((item) => {
      const row = makeElement("div");
      const summary = makeElement("p");
      setText(summary, [
        item.action, item.status, item.updatedAt, item.requestId, item.assetId, item.runId,
        item.assetCount ? `${item.assetCount}件` : "", labels[item.stage],
        item.written?.length ? `照合済みの行: ${item.written.join("、")}` : "",
      ].filter(Boolean).join(" / "));
      const file = makeElement("input");
      file.type = "file";
      file.hidden = item.stage !== "ORIGINAL_FILE_REQUIRED";
      file.setAttribute("aria-label", "保存時と同じファイル");
      const button = makeElement("button");
      button.type = "button";
      button.textContent = "照合して復旧";
      button.addEventListener("click", () => guard(async () => {
        const view = viewToken;
        const session = client().currentSession()?.token;
        const payload = { requestId: item.requestId };
        if (file.files?.[0]) payload.contentBase64 = await fileToBase64(file.files[0]);
        if (!viewCurrent(view) || client().currentSession()?.token !== session) return;
        const repaired = await callApi("operation.repair", payload);
        if (!viewCurrent(view)) return;
        if (repaired.outcome !== "success") {
          setText(dom.operationMessage, outcomeMessage(repaired));
          return;
        }
        const messages = {
          COMMITTED: "復旧が完了しました。",
          ALREADY_COMMITTED: "保存済みです。",
          FILE_MISMATCH: "保存時のファイルと一致しません。",
          MANUAL_REVIEW: "自動復旧できません。管理者はこの要求IDを控え、復旧手順に従って照合してください。",
        };
        clearFetched();
        await showOperations(messages[repaired.data.status]);
      }, button, "照合しています。", dom.operationMessage));
      row.append(summary, file, button);
      if (item.cancellable) {
        const cancel = makeElement("button");
        cancel.type = "button";
        cancel.textContent = "保存前なら取り消す";
        cancel.addEventListener("click", () => guard(async () => {
          const ask = options.confirm || globalThis.confirm;
          if (typeof ask !== "function" || !ask("保存された行がない場合だけ取り消します。元の要求は再実行できません。")) {
            return;
          }
          const view = viewToken;
          const cancelled = await callApi("operation.cancel", { requestId: item.requestId, reason: "保存前の取消" });
          if (!viewCurrent(view)) return;
          if (cancelled.outcome !== "success") {
            setText(dom.operationMessage, outcomeMessage(cancelled));
            return;
          }
          clearFetched();
          await showOperations("取り消しました。作業者は新しい操作で登録し直せます。");
        }, cancel, "取り消しています。", dom.operationMessage));
        row.append(cancel);
      }
      return row;
    }));
    setText(dom.operationMessage, [message, items.length ? `未完了 ${result.data.total}件（表示 ${items.length}件）` : "未完了の保存はありません。"].filter(Boolean).join(" "));
  }

  async function openSettings() {
    const token = beginView();
    showOnly("settings");
    setText(dom.pageTitle, "システム設定");
    if (dom.operationList) replace(dom.operationList);
    if (dom.operationMessage) setText(dom.operationMessage, "");
    if (dom.settingsMessage) {
      setText(dom.settingsMessage, "");
    }
    if (screenCache.settings) {
      if (dom.settingsEmail) {
        setText(dom.settingsEmail, screenCache.settings.notificationConfigured ? screenCache.settings.notificationEmailMasked : "未設定");
      }
      return;
    }
    const result = await callApi("admin.settings", {});
    if (!viewCurrent(token) || !dom.settingsEmail) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.settingsEmail, "未設定");
      setText(dom.settingsMessage, outcomeMessage(result));
      return;
    }
    screenCache.settings = result.data;
    setText(dom.settingsEmail, result.data.notificationConfigured ? result.data.notificationEmailMasked : "未設定");
  }

  function clearLocalSession() {
    options.storage.removeItem(SESSION_KEY);
    clearAuthenticatedState();
    showLogin("");
  }

  function makeElement(tag) {
    if (options.createElement) {
      return options.createElement(tag);
    }
    return document.createElement(tag);
  }

  function textLine(text) {
    const node = makeElement("p");
    node.textContent = text;
    return node;
  }

  function runStatusLabel(status) {
    if (status === "DRAFT") {
      return "開始前";
    }
    if (status === "OPEN") {
      return "実施中";
    }
    if (status === "CLOSED") {
      return "終了";
    }
    return status || "";
  }

  function emptyTargetResult() {
    return { outcome: "success", data: { items: [] } };
  }

  function upsertInventoryRun(run) {
    inventoryRunRows = [run, ...inventoryRunRows.filter((item) => item.runId !== run.runId)];
    inventoryRunRows.sort((left, right) => String(right.createdAt || "").localeCompare(String(left.createdAt || "")));
  }

  function inventoryActionLabel(action) {
    return {
      "inventory.create": "期間の作成",
      "inventory.start": "棚卸しの開始",
      "inventory.close": "棚卸しの終了",
      "inventory.addTarget": "対象への追加",
      "inventory.delete": "期間の削除",
      "inventory.update": "期間の訂正",
      "inventory.correct": "棚卸し結果の訂正",
    }[action] || "棚卸し操作";
  }

  function showInventoryRecovery(visible) {
    if (dom.inventoryResend) {
      dom.inventoryResend.hidden = !visible;
    }
    if (dom.inventoryDiscard) {
      dom.inventoryDiscard.hidden = !visible;
    }
  }
  showInventoryRecovery(false);

  function restoreInventoryRequest() {
    const pending = trackedRecords().find((record) => String(record.action).startsWith("inventory.")
      && (record.status === "unknown" || (record.status === "error" && record.error && record.error.code === "REPAIR_REQUIRED")));
    if (!pending) {
      return;
    }
    inventoryMutation = pending;
    if (pending.action === "inventory.create" && pending.payload) {
      if (dom.inventoryName) {
        dom.inventoryName.value = pending.payload.name || "";
      }
      if (dom.inventoryStart) {
        dom.inventoryStart.value = pending.payload.startDate || "";
      }
      if (dom.inventoryEnd) {
        dom.inventoryEnd.value = pending.payload.endDate || "";
      }
    }
    showInventoryRecovery(true);
    setText(dom.inventoryMessage, `「${inventoryActionLabel(pending.action)}」の結果が不明です。画面を離れても同じ要求を保持しています。同じ内容で再送してください。`);
  }

  async function sendInventory(action, payload) {
    const subjectId = payload && payload.runId ? payload.runId : "";
    const started = beginTracked(action, payload, subjectId);
    if (!started.ok) {
      const pending = inventoryActionLabel(started.existing && started.existing.action);
      setText(dom.inventoryMessage, `「${pending}」${blockedMessage(started)}`);
      showInventoryRecovery(started.code === "PAYLOAD_CHANGED");
      return;
    }
    const token = viewToken;
    const result = await callApi(action, started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (!viewCurrent(token)) {
      if (settled === "success") {
        screenCache.inventory.clear();
      }
      return;
    }
    if (settled === "success") {
      showInventoryRecovery(false);
      screenCache.inventory.clear();
      const done = {
        "inventory.create": "期間を作成しました。状態は開始前です。開始するまで作業者は確認できません。",
        "inventory.start": "棚卸しを開始しました。作業者が確認できます。",
        "inventory.close": "棚卸しを終了しました。履歴は残しています。",
        "inventory.addTarget": "対象に追加しました。作業者が確認できます。",
        "inventory.delete": "開始前の期間を削除しました。",
        "inventory.update": "期間の名称または日付を保存しました。",
        "inventory.correct": "棚卸し結果を訂正しました。進捗に反映しています。",
      };
      if (action === "inventory.addTarget" && dom.inventoryAddAssetNo) {
        dom.inventoryAddAssetNo.value = "";
      }
      if (action === "inventory.delete") {
        inventoryRunRows = inventoryRunRows.filter((item) => item.runId !== payload.runId);
        if (selectedRunId === payload.runId && dom.inventoryDetail) {
          selectedRunId = "";
          dom.inventoryDetail.hidden = true;
        }
        paintInventoryRuns();
        setText(dom.inventoryMessage, done[action]);
        return;
      }
      const run = result.data && result.data.run;
      if (run) {
        upsertInventoryRun(run);
        paintInventoryRuns();
        selectedRunId = run.runId;
        const progress = result.data.progress || {
          run,
          targetCount: 0,
          checkedCount: 0,
          uncheckedCount: 0,
          progressRate: null,
        };
        const empty = emptyTargetResult();
        paintInventoryDetail(progress, empty, empty, empty);
        setText(dom.inventoryMessage, done[action] || "反映しました。");
        if (run.status !== "DRAFT") {
          loadInventoryLists(run.runId);
        }
        return;
      }
      setText(dom.inventoryMessage, done[action] || "反映しました。");
      return;
    }
    showInventoryRecovery(settled === "unknown");
    if (settled === "unknown") {
      setText(dom.inventoryMessage, `「${inventoryActionLabel(action)}」の結果が不明です。入力は残しています。同じ内容で再送すると、同じ要求の処理結果を照合します。`);
      return;
    }
    const retry = result.error && result.error.retryable ? "入力を変えずに、同じボタンをもう一度押してください。" : "";
    setText(dom.inventoryMessage, `${outcomeMessage(result)}${retry ? ` ${retry}` : ""}`);
  }

  function inventoryAction(label, className, work, statusLabel) {
    const button = createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", () => {
      if (!statusLabel) {
        return press(button, () => work(), "読み込んでいます。");
      }
      return guard(work, button, statusLabel, dom.inventoryMessage);
    });
    return button;
  }

  function paintInventoryRuns() {
    replace(dom.inventoryRuns);
    const table = createElement("table");
    table.className = "inventory-table";
    const headRow = createElement("tr");
    for (const label of ["名称", "開始日", "終了日", "状態", "操作"]) {
      const cell = createElement("th");
      cell.textContent = label;
      headRow.appendChild(cell);
    }
    const head = createElement("thead");
    head.appendChild(headRow);
    const body = createElement("tbody");
    if (inventoryRunRows.length === 0) {
      const row = createElement("tr");
      const cell = createElement("td");
      cell.colSpan = 5;
      cell.textContent = "期間はまだありません。上の入力から作成できます。";
      row.appendChild(cell);
      body.appendChild(row);
    }
    for (const run of inventoryRunRows) {
      const row = createElement("tr");
      for (const value of [run.name, run.startDate, run.endDate, runStatusLabel(run.status)]) {
        const cell = createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      }
      const ops = createElement("td");
      ops.appendChild(inventoryAction("内容を見る", "secondary", () => go(`/inventory/${run.runId}`)));
      if (run.status === "DRAFT") {
        ops.appendChild(inventoryAction("開始", "", () => sendInventory("inventory.start", { runId: run.runId }), "棚卸しを開始しています。"));
        ops.appendChild(inventoryAction("削除", "danger", () => {
          const accepted = askConfirm(`「${run.name}」を削除します。開始前で、対象も確認履歴も無い期間だけ削除できます。実施中と終了済みは削除できません。削除しますか？`);
          if (!accepted) {
            setText(dom.inventoryMessage, "削除を取り消しました。");
            return;
          }
          return sendInventory("inventory.delete", { runId: run.runId });
        }, "開始前の期間を削除しています。"));
      }
      if (run.status === "OPEN") {
        ops.appendChild(inventoryAction("終了へ", "secondary", () => go(`/inventory/${run.runId}`)));
      }
      row.appendChild(ops);
      body.appendChild(row);
    }
    table.appendChild(head);
    table.appendChild(body);
    const wrap = createElement("div");
    wrap.className = "table-wrap";
    wrap.appendChild(table);
    dom.inventoryRuns.appendChild(wrap);
  }

  function clearInventoryDetail() {
    inventoryLists = null;
    if (dom.inventoryDetail) {
      dom.inventoryDetail.hidden = true;
    }
    setText(dom.inventorySummary, "");
    setText(dom.inventoryUpdated, "");
    if (dom.inventoryUnchecked) {
      replace(dom.inventoryUnchecked);
    }
    if (dom.inventoryChecked) {
      replace(dom.inventoryChecked);
    }
    if (dom.inventoryHistory) {
      replace(dom.inventoryHistory);
    }
    if (dom.inventoryStartButton) {
      dom.inventoryStartButton.hidden = true;
    }
    if (dom.inventoryCloseButton) {
      dom.inventoryCloseButton.hidden = true;
    }
    if (dom.inventoryDeleteButton) {
      dom.inventoryDeleteButton.hidden = true;
    }
    if (dom.inventoryAcknowledge && dom.inventoryAcknowledge.parentElement) {
      dom.inventoryAcknowledge.parentElement.hidden = true;
    }
    if (dom.inventoryAddTargetPanel) {
      dom.inventoryAddTargetPanel.hidden = true;
    }
  }

  function showInventoryRetry(message) {
    clearInventoryDetail();
    setText(dom.inventoryMessage, message);
    if (dom.inventoryRetry) {
      dom.inventoryRetry.hidden = false;
    }
  }

  function paintInventoryDetail(current, unchecked, checked, history, listsFetchedAt) {
    dom.inventoryDetail.hidden = false;
    const rate = current.progressRate == null ? "対象なし" : `${current.progressRate}%`;
    setText(dom.inventorySummary, `${current.run.name}　状態 ${runStatusLabel(current.run.status)}　対象 ${current.targetCount}　確認済み ${current.checkedCount}　未確認 ${current.uncheckedCount}　対象外 ${current.excludedCount || 0}　進捗 ${rate}`);
    if (dom.inventoryEditName) {
      dom.inventoryEditName.value = current.run.name || "";
      dom.inventoryEditStart.value = current.run.startDate || "";
      dom.inventoryEditEnd.value = current.run.endDate || "";
    }
    const numberAt = current.fetchedAt || "";
    const listsAt = listsFetchedAt || numberAt;
    inventoryLists = {
      runId: current.run.runId,
      unchecked,
      checked,
      history,
      fetchedAt: listsAt,
    };
    if (dom.inventoryUpdated) {
      if (numberAt && listsAt && numberAt !== listsAt) {
        setText(dom.inventoryUpdated, `進捗の数値 ${formatTimestamp(numberAt)}。確認対象と履歴 ${formatTimestamp(listsAt)}。数値と明細の取得時刻は違います。`);
      } else {
        setText(dom.inventoryUpdated, numberAt ? `進捗の取得 ${formatTimestamp(numberAt)}` : "");
      }
    }
    if (dom.inventoryRetry) {
      dom.inventoryRetry.hidden = true;
    }
    if (dom.inventoryStartButton) {
      dom.inventoryStartButton.hidden = current.run.status !== "DRAFT";
    }
    if (dom.inventoryCloseButton) {
      dom.inventoryCloseButton.hidden = current.run.status !== "OPEN";
    }
    if (dom.inventoryDeleteButton) {
      dom.inventoryDeleteButton.hidden = current.run.status !== "DRAFT";
    }
    if (dom.inventoryAcknowledge && dom.inventoryAcknowledge.parentElement) {
      dom.inventoryAcknowledge.parentElement.hidden = current.run.status !== "OPEN";
    }
    if (dom.inventoryAddTargetPanel) {
      dom.inventoryAddTargetPanel.hidden = current.run.status !== "OPEN";
    }
    if (current.run.status === "OPEN") {
      activeInventory = { runId: current.run.runId, name: current.run.name || "実施中の棚卸し" };
      syncAddTargetUi();
    }
    replace(dom.inventoryUnchecked, ...linesFor(unchecked, false));
    replace(dom.inventoryChecked, ...linesFor(checked, true));
    replace(dom.inventoryHistory, ...(history.outcome === "success" && history.data ? history.data.items : []).map((item) => textLine(`${item.createdAt} ${item.assetNo} ${item.condition} ${item.note || ""}`)));
  }

  async function loadInventoryLists(runId) {
    const token = viewToken;
    const [unchecked, checked, history] = await Promise.all([
      callApi("inventory.targets", { runId, view: "unchecked" }),
      callApi("inventory.targets", { runId, view: "checked" }),
      callApi("inventory.history", { runId }),
    ]);
    if (token !== viewToken || selectedRunId !== runId) {
      return;
    }
    if (unchecked.outcome !== "success" || checked.outcome !== "success" || history.outcome !== "success") {
      showInventoryRetry("確認対象と履歴を取得できませんでした。再取得を押してください。");
      return;
    }
    const fetchedAt = new Date(clock()).toISOString();
    inventoryLists = { runId, unchecked, checked, history, fetchedAt };
    replace(dom.inventoryUnchecked, ...linesFor(unchecked, false));
    replace(dom.inventoryChecked, ...linesFor(checked, true));
    replace(dom.inventoryHistory, ...(history.data && history.data.items ? history.data.items : []).map((item) => textLine(`${item.createdAt} ${item.assetNo} ${item.condition} ${item.note || ""}`)));
  }

  async function openInventory(runId) {
    if (!dom.inventoryRuns) {
      return;
    }
    const token = beginView();
    showOnly("inventory");
    setText(dom.pageTitle, "棚卸し管理");
    selectedRunId = runId || "";
    clearInventoryDetail();
    if (dom.inventoryRetry) {
      dom.inventoryRetry.hidden = true;
    }
    const key = selectedRunId;
    const loadingLabel = "期間を読み込んでいます。";
    const cached = screenCache.inventory.get(key);
    if (cached) {
      inventoryRunRows = (cached.listed.data && cached.listed.data.runs) || [];
      paintInventoryRuns();
      if (!selectedRunId) {
        dom.inventoryDetail.hidden = true;
        restoreInventoryRequest();
        return;
      }
      const cachedAt = cached.fetchedAt || "";
      if (cachedAt) {
        cached.progress.data.fetchedAt = cachedAt;
      }
      paintInventoryDetail(cached.progress.data, cached.unchecked, cached.checked, cached.history, cachedAt);
      restoreInventoryRequest();
      return;
    }
    setText(dom.inventoryMessage, loadingLabel);
    try {
      const listed = await requestProgress();
      if (!viewCurrent(token)) {
        return;
      }
      if (listed.outcome !== "success" || !listed.data) {
        if (selectedRunId) {
          showInventoryRetry(`${outcomeMessage(listed)} この期間の内容を取得できませんでした。再取得を押してください。`);
        } else {
          setText(dom.inventoryMessage, `${outcomeMessage(listed)} 期間一覧を、もう一度開き直してください。`);
        }
        return;
      }
      inventoryRunRows = listed.data.runs || [];
      paintInventoryRuns();
      if (!selectedRunId) {
        dom.inventoryDetail.hidden = true;
        screenCache.inventory.set(key, { listed });
        setText(dom.inventoryMessage, "");
        return;
      }
      const selected = inventoryRunRows.find((item) => item.runId === selectedRunId);
      if (selected && selected.status === "DRAFT") {
        const progress = {
          run: selected,
          targetCount: 0,
          checkedCount: 0,
          uncheckedCount: 0,
          progressRate: null,
        };
        const empty = emptyTargetResult();
        screenCache.inventory.set(key, {
          listed,
          progress: { outcome: "success", data: progress },
          unchecked: empty,
          checked: empty,
          history: empty,
        });
        paintInventoryDetail(progress, empty, empty, empty);
        setText(dom.inventoryMessage, "");
        return;
      }
      const progress = await callApi("inventory.progress", { runId: selectedRunId });
      if (!viewCurrent(token)) {
        return;
      }
      if (progress.outcome !== "success" || !progress.data || !progress.data.run || progress.data.run.runId !== selectedRunId) {
        showInventoryRetry(`${outcomeMessage(progress)} この期間の内容を取得できませんでした。再取得を押してください。`);
        return;
      }
      const applied = await loadAgreedInventory(token, selectedRunId, progress.data);
      if (!viewCurrent(token)) {
        return;
      }
      if (!applied.ok) {
        showInventoryRetry(applied.message);
        return;
      }
      const fetchedAt = applied.fetchedAt;
      progress.data.fetchedAt = fetchedAt;
      screenCache.inventory.set(key, { listed, progress, unchecked: applied.unchecked, checked: applied.checked, history: applied.history, fetchedAt });
      paintInventoryDetail(progress.data, applied.unchecked, applied.checked, applied.history, fetchedAt);
      setText(dom.inventoryMessage, "");
    } finally {
      if (dom.inventoryMessage && dom.inventoryMessage.textContent === loadingLabel) {
        setText(dom.inventoryMessage, "");
      }
      if (dom.inventoryMessage && dom.inventoryMessage.textContent === "") {
        restoreInventoryRequest();
      }
    }
  }

  function listedCount(result) {
    if (!result || result.outcome !== "success" || !result.data || !Array.isArray(result.data.items)) {
      return null;
    }
    return typeof result.data.total === "number" ? result.data.total : result.data.items.length;
  }

  function detailsAgree(progress, unchecked, checked) {
    return listedCount(unchecked) === progress.uncheckedCount && listedCount(checked) === progress.checkedCount;
  }

  function snapshotParts(data) {
    if (!data || !data.snapshot || !data.snapshot.unchecked || !data.snapshot.checked || !data.snapshot.history) {
      return null;
    }
    return {
      unchecked: { outcome: "success", data: data.snapshot.unchecked },
      checked: { outcome: "success", data: data.snapshot.checked },
      history: { outcome: "success", data: data.snapshot.history },
      fetchedAt: data.snapshot.fetchedAt || data.fetchedAt || new Date(clock()).toISOString(),
    };
  }

  async function loadAgreedInventory(token, runId, progress) {
    const snap = snapshotParts(progress);
    if (snap) {
      if (!detailsAgree(progress, snap.unchecked, snap.checked)) {
        return { ok: false, message: "集計と明細が一致しません。再取得してください。" };
      }
      return { ok: true, ...snap };
    }
    const [unchecked, checked, history] = await Promise.all([
      callApi("inventory.targets", { runId, view: "unchecked" }),
      callApi("inventory.targets", { runId, view: "checked" }),
      callApi("inventory.history", { runId }),
    ]);
    if (!viewCurrent(token)) {
      return { ok: false, message: "" };
    }
    if (unchecked.outcome !== "success" || checked.outcome !== "success" || history.outcome !== "success") {
      return { ok: false, message: "確認対象と履歴を取得できませんでした。再取得を押してください。" };
    }
    if (!detailsAgree(progress, unchecked, checked)) {
      return { ok: false, message: "集計と明細が一致しません。再取得してください。" };
    }
    return { ok: true, unchecked, checked, history, fetchedAt: new Date(clock()).toISOString() };
  }

  function linesFor(result, correctable) {
    if (!result || result.outcome !== "success" || !result.data) {
      return [textLine(outcomeMessage(result))];
    }
    if (result.data.items.length === 0) {
      return [textLine("該当なし")];
    }
    const run = inventoryRunRows.find((item) => item.runId === selectedRunId);
    const canCorrect = correctable && run && (run.status === "OPEN" || run.status === "CLOSED");
    return result.data.items.flatMap((item) => {
      const button = makeElement("button");
      button.type = "button";
      button.textContent = `${item.assetNo} ${item.name} ${item.checked ? item.latestCondition : "未確認"}`;
      button.addEventListener("click", () => press(button, async () => {
        const token = viewToken;
        const runId = selectedRunId;
        const history = await callApi("inventory.history", { runId, assetId: item.assetId });
        if (token !== viewToken || selectedRunId !== runId) {
          return;
        }
        replace(dom.inventoryHistory, ...(history.data && history.data.items ? history.data.items : []).map((entry) => textLine(`${entry.createdAt} ${entry.condition} ${entry.note || ""}`)));
      }, "履歴を読み込んでいます。"));
      if (!canCorrect || !item.checked) {
        return [button];
      }
      const undo = makeElement("button");
      undo.type = "button";
      undo.textContent = "未確認に戻す";
      undo.addEventListener("click", () => press(undo, () => correctInventory(item.assetId, "uncheck", ""), "訂正しています。"));
      const select = makeElement("select");
      for (const [value, label] of [["A", "A：問題なし"], ["B", "B：整備必要"], ["C", "C：交換推奨"], ["D", "D：使用不可"], ["F", "F：廃棄予定"]]) {
        const option = makeElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      }
      const fix = makeElement("button");
      fix.type = "button";
      fix.textContent = "この状態に直す";
      fix.addEventListener("click", () => press(fix, () => correctInventory(item.assetId, "set", select.value), "訂正しています。"));
      return [button, undo, select, fix];
    });
  }

  function correctInventory(assetId, mode, condition) {
    const ask = options.prompt || globalThis.prompt;
    const reason = typeof ask === "function" ? ask("訂正の理由を入力してください。") : "";
    if (!reason || !String(reason).trim()) {
      setText(dom.inventoryMessage, "訂正するには理由が必要です。");
      return;
    }
    return sendInventory("inventory.correct", {
      runId: selectedRunId,
      assetId,
      mode,
      condition,
      reason: String(reason).trim(),
    });
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || "");
        resolve(text.includes(",") ? text.split(",").pop() : text);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async function uploadCurrentFile(input, kind, mimeType) {
    if (!asset || asset.assetId !== loadedAssetId || attachmentOwner !== asset.assetId || !input || !input.files || !input.files[0]) {
      setText(dom.formResult, asset && asset.assetId === loadedAssetId && attachmentOwner === asset.assetId ? "ファイルを選択してください。" : "表示中の資産の取得が終わるまで添付できません。");
      return;
    }
    const token = viewToken;
    const targetId = asset.assetId;
    const fileOwner = attachmentOwner;
    const uploadPayload = {
      assetId: targetId,
      kind,
      mimeType,
      fileName: input.files[0].name,
      contentBase64: await fileToBase64(input.files[0]),
    };
    if (!viewCurrent(token) || loadedAssetId !== targetId || attachmentOwner !== fileOwner) return;
    const started = beginTracked("attachment.upload", uploadPayload, `${targetId}:${kind}`);
    if (!started.ok) {
      setText(dom.formResult, blockedMessage(started));
      return;
    }
    const result = await callApi("attachment.upload", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (!viewCurrent(token) || loadedAssetId !== targetId || attachmentOwner !== fileOwner) {
      return;
    }
    if (settled === "unknown") {
      setText(dom.formResult, "添付の結果が不明です。同じファイルのまま、もう一度登録すると同じ要求を照合します。");
      return;
    }
    if (result.outcome !== "success") {
      setText(dom.formResult, outcomeMessage(result) || "アップロードに失敗しました。同じファイルで再送してください。");
      return;
    }
    input.value = "";
    clearFetched();
    await openEdit(targetId);
    setText(dom.formResult, "ファイルを登録しました。");
  }

  function renderAttachments(items) {
    if (!dom.attachmentList) {
      return;
    }
    const buttons = items.map((item) => {
      const button = createElement("button");
      button.type = "button";
      const kindLabel = { PHOTO: "写真", RECEIPT: "PDF", DISPOSAL_PROOF: "廃棄証明" };
      const lifeLabel = { ACTIVE: "有効", REPLACED: "外した写真", DELETED: "削除済み" };
      button.textContent = `${kindLabel[item.kind] || "添付"} ${item.originalName || ""} ${lifeLabel[item.lifecycle] || ""}`.trim();
      button.addEventListener("click", () => press(button, async () => {
        const token = viewToken;
        const result = await callApi("attachment.read", { attachmentId: item.attachmentId });
        if (token !== viewToken) {
          return;
        }
        if (result.outcome !== "success" || !result.data) {
          setText(dom.formResult, outcomeMessage(result));
          return;
        }
        const safeMime = ATTACHMENT_MIME[item.kind];
        if (!safeMime || result.data.mimeType !== safeMime) {
          setText(dom.formResult, "添付ファイルの形式が想定と違うため開けません。");
          return;
        }
        if (item.kind === "PHOTO" && dom.photoPreview) {
          dom.photoPreview.src = `data:${safeMime};base64,${result.data.contentBase64}`;
          dom.photoPreview.hidden = false;
          return;
        }
        const binary = atob(result.data.contentBase64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }
        const url = URL.createObjectURL(new Blob([bytes], { type: safeMime }));
        window.open(url, "_blank", "noopener");
      }, "添付を開いています。"));
      return button;
    });
    replace(dom.attachmentList, ...(buttons.length ? buttons : [textLine("添付なし")]));
  }

  function paintQrLabels(records) {
    replace(dom.printSheet);
    let drawn = 0;
    for (const record of records) {
      if (!record) {
        continue;
      }
      const accepted = acceptQrPayload(record.assetId, `INV1:${record.assetId}`);
      if (!accepted.ok) {
        continue;
      }
      const label = createElement("div");
      label.className = "qr-label";
      const canvas = createElement("canvas");
      const number = createElement("p");
      const name = createElement("p");
      setText(number, record.assetNo);
      setText(name, record.name);
      try {
        drawQrCanvas(canvas, encodeQr(options.qrcode || globalThis.qrcode, accepted.value));
      } catch {
        continue;
      }
      label.appendChild(canvas);
      label.appendChild(number);
      label.appendChild(name);
      dom.printSheet.appendChild(label);
      drawn += 1;
    }
    return drawn;
  }

  function singleLabel() {
    return dom.qrCanvas && dom.qrCanvas.parentElement;
  }

  function showQrLabels(records, skipped) {
    const drawn = paintQrLabels(records);
    const single = singleLabel();
    if (single) {
      single.hidden = true;
    }
    showOnly("print");
    setText(dom.pageTitle, `QRラベル ${drawn}件`);
    const omitted = skipped > 0 ? `${skipped}件は番号か名前が無いため出していません。` : "";
    setText(dom.printMessage, drawn > 0
      ? `${drawn}件のQRを用意しました。1ページに複数枚並びます。印刷を押すと、この画面のラベルだけが出ます。${omitted}`
      : "印刷できるQRがありません。");
  }

  async function openBulkPrint() {
    const payloads = qrPayloads([...selectedAssets]);
    if (!dom.printSheet || payloads.length === 0) {
      setText(dom.notice, "印刷する資産を選択してください。");
      return;
    }
    const token = beginView();
    const records = await Promise.all(payloads.map(async (payload) => {
      const assetId = payload.slice("INV1:".length);
      const known = knownAssets.get(assetId);
      if (known && known.assetNo && known.name) {
        return known;
      }
      const result = await callApi("asset.detail", { assetId });
      return result.outcome === "success" && result.data ? result.data.asset : null;
    }));
    if (!viewCurrent(token)) {
      return;
    }
    showQrLabels(records, 0);
  }

  async function openSearchPrint() {
    const token = beginView();
    const firstBuilt = buildListPayload({ ...listState, page: 1 });
    if (!firstBuilt.ok) {
      setText(dom.listMessage, firstBuilt.message);
      return;
    }
    const first = await callApi("asset.list", { ...firstBuilt.payload, pageSize: 100 });
    if (!viewCurrent(token)) {
      return;
    }
    if (first.outcome !== "success" || !first.data || !Number.isInteger(first.data.total) || !Number.isInteger(first.data.pageSize) || first.data.pageSize < 1) {
      setText(dom.listMessage, LIST_FAILED);
      return;
    }
    const pageCount = first.data.total === 0 ? 1 : Math.ceil(first.data.total / first.data.pageSize);
    const pages = [first.data];
    for (let index = 0; index < pageCount - 1; index += 1) {
      if (!viewCurrent(token)) {
        return;
      }
      const built = buildListPayload({ ...listState, page: index + 2 });
      if (!built.ok) {
        setText(dom.listMessage, LIST_FAILED);
        return;
      }
      const next = await callApi("asset.list", { ...built.payload, pageSize: 100 });
      if (!viewCurrent(token)) return;
      if (!next || next.outcome !== "success" || !next.data) {
        setText(dom.listMessage, LIST_FAILED);
        return;
      }
      pages.push(next.data);
    }
    const printable = printableAssets(pages);
    if (!printable.ok) {
      setText(dom.listMessage, LIST_FAILED);
      return;
    }
    if (printable.items.length === 0) {
      setText(dom.listMessage, "印刷する資産がありません。");
      return;
    }
    showQrLabels(printable.items, printable.skipped);
  }

  async function openDisposal() {
    if (!dom.disposalPlanned) {
      return;
    }
    const token = beginView();
    disposalAsset = null;
    resetDisposalInputs();
    if (dom.disposalForm) {
      dom.disposalForm.hidden = true;
    }
    showOnly("disposal");
    setText(dom.pageTitle, "廃棄管理");
    if (screenCache.disposal) {
      replace(dom.disposalPlanned, ...disposalLines(screenCache.disposal.planned, true));
      replace(dom.disposalHistory, ...disposalLines(screenCache.disposal.history, false));
      return;
    }
    setText(dom.disposalMessage, "読み込んでいます。");
    const [planned, history] = await Promise.all([
      callApi("disposal.list", { view: "planned" }),
      callApi("disposal.list", { view: "completed" }),
    ]);
    if (!viewCurrent(token)) {
      return;
    }
    if (planned.outcome === "success" && history.outcome === "success") {
      screenCache.disposal = { planned, history };
    }
    replace(dom.disposalPlanned, ...disposalLines(planned, true));
    replace(dom.disposalHistory, ...disposalLines(history, false));
    if (dom.disposalMessage && dom.disposalMessage.textContent === "読み込んでいます。") {
      setText(dom.disposalMessage, "");
    }
  }

  function disposalLines(result, selectable) {
    if (!result || result.outcome !== "success" || !result.data) {
      return [textLine(outcomeMessage(result))];
    }
    if (result.data.items.length === 0) {
      return [textLine("該当なし")];
    }
    return result.data.items.map((item) => {
      const button = createElement("button");
      button.type = "button";
      button.textContent = selectable ? `${item.assetNo} ${item.name}` : `${item.assetNo} ${item.disposalDate} ${item.method}`;
      if (selectable) {
        button.addEventListener("click", () => {
          resetDisposalInputs();
          disposalAsset = item;
          disposalInputOwner = item.assetId;
          dom.disposalForm.hidden = false;
          setText(dom.disposalTarget, `${item.assetNo} ${item.name}`);
        });
      }
      return button;
    });
  }

  async function completeDisposal() {
    if (!disposalAsset || !disposalAsset.assetId) {
      return;
    }
    const targetId = disposalAsset.assetId;
    const token = viewToken;
    if (disposalInputOwner !== targetId) {
      setText(dom.disposalMessage, "廃棄の入力が別の資産のものです。対象を選び直してください。");
      return;
    }
    if (!dom.disposalConfirm.checked) {
      setText(dom.disposalMessage, "廃棄完了の確認にチェックしてください。");
      return;
    }
    const payload = {
      assetId: disposalAsset.assetId,
      expectedVersion: disposalAsset.version,
      disposalDate: dom.disposalDate.value,
      method: dom.disposalMethod.value,
      note: dom.disposalNote.value,
    };
    const file = dom.disposalFile.files && dom.disposalFile.files[0];
    if (file) {
      payload.kind = "DISPOSAL_PROOF";
      payload.mimeType = "application/pdf";
      payload.fileName = file.name;
      payload.contentBase64 = await fileToBase64(file);
    }
    if (!viewCurrent(token) || disposalInputOwner !== targetId) return;
    const started = beginTracked("disposal.complete", payload, targetId);
    if (!started.ok) {
      setText(dom.disposalMessage, blockedMessage(started));
      return;
    }
    const result = await callApi("disposal.complete", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (!viewCurrent(token) || !disposalAsset || disposalAsset.assetId !== targetId) {
      return;
    }
    if (settled === "unknown") {
      setText(dom.disposalMessage, "廃棄完了の結果が不明です。同じ内容で、もう一度完了を押すと同じ要求を照合します。");
      return;
    }
    setText(dom.disposalMessage, result.outcome === "success" ? "廃棄完了として記録しました。" : outcomeMessage(result));
    if (result.outcome === "success") {
      disposalAsset = null;
      dom.disposalForm.hidden = true;
      clearFetched();
      await openDisposal();
    }
  }

  async function openRoute(path) {
    const endBusy = beginBusy("読み込んでいます。");
    try {
    const route = parseRoute(path);
    setText(dom.notice, "");
    setText(dom.alert, "");
    if (route.name === "settings") {
      await openSettings();
      return;
    }
    if (route.name === "masters") {
      await openMasters();
      return;
    }
    if (route.name === "inventory") {
      await openInventory(route.runId || "");
      return;
    }
    if (route.name === "disposal") {
      await openDisposal();
      return;
    }
    if (route.name === "list") {
      await openList();
      return;
    }
    if (route.name === "form" && route.mode === "create") {
      await openCreate();
      return;
    }
    if (route.name === "form") {
      await openEdit(route.assetId);
      return;
    }
    if (route.name === "print") {
      await openPrint(route.assetId);
      return;
    }
    await openDashboard();
    } finally {
      endBusy();
    }
  }

  async function save() {
    if (mode === "edit" && !editsMatch(asset && asset.assetId)) {
      setText(dom.formResult, "表示中の資産の取得が終わるまで更新できません。");
      return;
    }
    const token = viewToken;
    const targetId = mode === "edit" && asset ? asset.assetId : "";
    const built = validateAssetInput(readInput(), masters, mode === "edit" ? asset : null);
    if (!built.ok) {
      showErrors(built.errors);
      return;
    }
    showErrors({});
    const payload = { ...built.payload };
    if (mode === "create" && dom.quantity) {
      const quantity = Number(dom.quantity.value || "1");
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30) {
        setText(dom.formResult, "数量は1から30です。");
        return;
      }
      if (quantity > 1) {
        payload.quantity = quantity;
      }
    }
    const actionName = mode === "edit" ? "asset.update" : "asset.create";
    const started = beginTracked(actionName, payload, targetId);
    if (!started.ok) {
      setText(dom.alert, blockedMessage(started));
      refreshMutationButtons();
      return;
    }
    const result = await callApi(actionName, started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (!viewCurrent(token) || (targetId && loadedAssetId !== targetId)) {
      return;
    }
    if (settled === "success" && result.data && result.data.asset) {
      clearFetched();
      const created = result.data.assets && result.data.assets.length > 1
        ? result.data.assets.map((item) => item.asset)
        : [result.data.asset];
      for (const record of created) {
        knownAssets.set(record.assetId, record);
        selectedAssets.add(record.assetId);
      }
      asset = result.data.asset;
      loadedAssetId = asset.assetId;
      mode = "edit";
      fillForm(asset);
      dom.openQrButton.hidden = false;
      if (dom.quantityWrap) {
        dom.quantityWrap.hidden = true;
      }
      pendingInventoryAssetIds = created.map((record) => record.assetId);
      const baseMessage = created.length > 1
        ? `${created.length}件を登録しました。資産番号は ${created.map((record) => record.assetNo).join("、")} です。`
        : `登録内容を保存しました。資産番号は ${asset.assetNo} です。`;
      if (activeInventory) {
        setText(dom.formResult, `${baseMessage} 「${activeInventory.name}」の対象に追加できます。`);
        syncAddTargetUi();
      } else {
        setText(dom.formResult, baseMessage);
        syncAddTargetUi();
      }
      if (created.length > 1) {
        await openBulkPrint();
      }
      setText(dom.alert, "");
      refreshMutationButtons();
      return;
    }
    if (settled !== "unknown") {
      mutation = { status: "error", requestId: started.requestId, payload: started.payload, error: result.error };
    }
    setText(dom.formResult, "");
    setText(dom.alert, outcomeMessage(result));
    refreshMutationButtons();
  }

  if (dom.operationRefresh) {
    const button = dom.operationRefresh;
    button.addEventListener("click", () => guard(() => showOperations(), button, "読み込んでいます。", dom.operationMessage));
  }

  if (dom.loginForm) {
    dom.loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      return dom.loginButton.click();
    });
  }
  if (dom.searchForm) {
    dom.searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      return dom.searchButton.click();
    });
  }
  if (dom.assetForm) {
    dom.assetForm.addEventListener("submit", (event) => {
      event.preventDefault();
      return dom.saveButton.click();
    });
  }

  dom.loginButton.addEventListener("click", async () => {
    if (dom.loginButton.disabled) {
      return;
    }
    if (!apiEndpoint) {
      setText(dom.loginMessage, "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
      return;
    }
    const password = dom.adminPassword.value;
    dom.adminPassword.value = "";
    dom.loginButton.disabled = true;
    markBusy(dom.loginButton, true);
    showStatus("ログインしています。");
    setText(dom.loginMessage, "ログインしています。");
    let entered = false;
    try {
      const result = await client().loginAdmin(password);
      if (result.outcome !== "success" || !result.data || result.data.role !== "ADMIN") {
        if (result.data && result.data.role && result.data.role !== "ADMIN") {
          await client().logout();
          showLogin("管理者の画面です。作業者のセッションでは開けません。");
          return;
        }
        setText(dom.loginMessage, outcomeMessage(result) || "ログインできませんでした。パスワードを確認して、もう一度ログインを押してください。");
        return;
      }
      showShell();
      entered = true;
    } catch {
      setText(dom.loginMessage, "処理を完了できませんでした。通信を確認して、もう一度ログインを押してください。");
    } finally {
      dom.loginButton.disabled = false;
      markBusy(dom.loginButton, false);
      showStatus("");
    }
    if (entered) {
      await go("/dashboard");
    }
  });

  dom.logoutButton.addEventListener("click", () => guard(async () => {
    if (hasUnresolved() && !askConfirm("結果が不明な保存が残っています。ログアウトすると、この画面から同じ要求を再送できなくなります。ログアウトしますか？")) {
      setText(dom.alert, "ログアウトを取り消しました。不明な要求は残しています。");
      return;
    }
    const result = await client().logout();
    if (result.outcome !== "success") {
      setText(dom.alert, outcomeMessage(result) || "ログアウトできたとは扱えません。");
      return;
    }
    clearAuthenticatedState();
    masters = null;
    asset = null;
    mutation = null;
    inventoryMutation = null;
    clearFetched();
    showLogin("ログアウトしました。");
  }, dom.logoutButton, "ログアウトしています。", dom.alert));

  dom.navDashboard.addEventListener("click", () => press(dom.navDashboard, () => go("/dashboard")));
  dom.navAssets.addEventListener("click", () => press(dom.navAssets, () => go("/assets")));
  dom.navNew.addEventListener("click", () => press(dom.navNew, () => go("/assets/new")));
    if (dom.navSettings) {
      dom.navSettings.addEventListener("click", () => press(dom.navSettings, () => go("/settings")));
    }
    if (dom.navMasters) {
      dom.navMasters.addEventListener("click", () => press(dom.navMasters, () => go("/masters")));
    }
    if (dom.bulkApplyButton) {
      dom.bulkApplyButton.addEventListener("click", () => guard(() => applyBulkEdit(), dom.bulkApplyButton, "選択した資産を変更しています。", dom.listMessage));
    }
    if (dom.masterCreateButton) {
      dom.masterCreateButton.addEventListener("click", () => guard(() => createMaster(), dom.masterCreateButton, "追加しています。", dom.masterMessage));
    }
  if (dom.navInventory) {
    dom.navInventory.addEventListener("click", () => press(dom.navInventory, () => go("/inventory")));
  }
  if (dom.navDisposal) {
    dom.navDisposal.addEventListener("click", () => press(dom.navDisposal, () => go("/disposal")));
  }
  if (dom.clearSelectionButton) {
    dom.clearSelectionButton.addEventListener("click", () => {
      selectedAssets.clear();
      selectedAssetInfo.clear();
      if (dom.selectionCount) {
        setText(dom.selectionCount, "0件選択");
      }
      return press(dom.clearSelectionButton, () => openList(), "一覧を読み込んでいます。");
    });
  }
  if (dom.printSelectedButton) {
    dom.printSelectedButton.addEventListener("click", () => press(dom.printSelectedButton, () => openBulkPrint(), "選択したQRを集めています。"));
  }
  if (dom.printSearchButton) {
    dom.printSearchButton.addEventListener("click", () => guard(() => openSearchPrint(), dom.printSearchButton, "検索結果のQRを集めています。", dom.listMessage));
  }
  async function sendAssetCorrection(action, payload, successText) {
    const started = beginTracked(action, payload, payload.assetId);
    if (!started.ok) {
      setText(dom.formResult, blockedMessage(started));
      return;
    }
    const token = viewToken;
    const result = await callApi(action, started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale" || !viewCurrent(token)) return;
    if (settled === "success") {
      clearFetched();
      setText(dom.formResult, successText);
      if (action === "asset.void") {
        go("/assets");
        return;
      }
      return openEdit(payload.assetId);
    }
    setText(dom.formResult, settled === "unknown"
      ? "結果が不明です。同じボタンをもう一度押すと、同じ要求を照合します。"
      : outcomeMessage(result));
  }
  if (dom.clearPhotoButton) {
    dom.clearPhotoButton.addEventListener("click", () => {
      if (!asset || !asset.photoAttachmentId) return;
      const ask = options.confirm || globalThis.confirm;
      if (typeof ask !== "function" || !ask("登録済みの現在の写真を外します。過去の棚卸し履歴にある写真の記録は残します。")) return;
      return guard(() => sendAssetCorrection("asset.clearPhoto", {
        assetId: asset.assetId,
        expectedVersion: asset.version,
      }, "現在の写真を外しました。別の写真は、これまでどおり追加できます。"), dom.clearPhotoButton, "写真を外しています。", dom.formResult);
    });
  }
  if (dom.voidAssetButton) {
    dom.voidAssetButton.addEventListener("click", () => {
      if (!asset || asset.lifecycle !== "ACTIVE") return;
      const ask = options.confirm || globalThis.confirm;
      if (typeof ask !== "function" || !ask("この資産を誤登録として一覧と今後の棚卸し対象から外します。廃棄ではありません。過去の履歴は残します。")) return;
      return guard(() => sendAssetCorrection("asset.void", {
        assetId: asset.assetId,
        expectedVersion: asset.version,
      }, "誤登録として外しました。"), dom.voidAssetButton, "削除しています。", dom.formResult);
    });
  }
  if (dom.inventoryExportButton) {
    dom.inventoryExportButton.addEventListener("click", () => guard(async () => {
      const result = await callApi("inventory.export", { runId: selectedRunId });
      if (result.outcome !== "success" || !result.data) {
        setText(dom.inventoryMessage, outcomeMessage(result));
        return;
      }
      const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.filename || "inventory.csv";
      link.click();
      URL.revokeObjectURL(url);
      setText(dom.inventoryMessage, `${result.data.total}件をCSVにしました。`);
    }, dom.inventoryExportButton, "CSVを作っています。", dom.inventoryMessage));
  }
  if (dom.inventoryUpdateButton) {
    dom.inventoryUpdateButton.addEventListener("click", () => guard(() => sendInventory("inventory.update", {
      runId: selectedRunId,
      name: dom.inventoryEditName.value,
      startDate: dom.inventoryEditStart.value,
      endDate: dom.inventoryEditEnd.value,
    }), dom.inventoryUpdateButton, "期間を保存しています。", dom.inventoryMessage));
  }
  if (dom.photoUpload) {
    dom.photoUpload.addEventListener("click", () => guard(() => uploadCurrentFile(dom.photoFile, "PHOTO", "image/jpeg"), dom.photoUpload, "写真を登録しています。", dom.formResult));
  }
  if (dom.pdfUpload) {
    dom.pdfUpload.addEventListener("click", () => guard(() => uploadCurrentFile(dom.pdfFile, "RECEIPT", "application/pdf"), dom.pdfUpload, "PDFを登録しています。", dom.formResult));
  }
  if (dom.disposalComplete) {
    dom.disposalComplete.addEventListener("click", () => guard(() => completeDisposal(), dom.disposalComplete, "廃棄完了を記録しています。", dom.disposalMessage));
  }
  if (dom.inventoryCreate) {
    dom.inventoryCreate.addEventListener("click", () => guard(() => sendInventory("inventory.create", {
      name: dom.inventoryName.value,
      startDate: dom.inventoryStart.value,
      endDate: dom.inventoryEnd.value,
    }), dom.inventoryCreate, "期間を作成しています。", dom.inventoryMessage));
  }
  if (dom.inventoryStartButton) {
    dom.inventoryStartButton.addEventListener("click", () => guard(() => sendInventory("inventory.start", { runId: selectedRunId }), dom.inventoryStartButton, "棚卸しを開始しています。", dom.inventoryMessage));
  }
  if (dom.inventoryCloseButton) {
    dom.inventoryCloseButton.addEventListener("click", () => guard(() => {
      if (!dom.inventoryAcknowledge.checked) {
        setText(dom.inventoryMessage, "終了するには、「未確認が残っていても終了する」にチェックしてください。");
        return;
      }
      return sendInventory("inventory.close", { runId: selectedRunId, acknowledge: true });
    }, dom.inventoryCloseButton, "棚卸しを終了しています。", dom.inventoryMessage));
  }
  if (dom.inventoryAddTargetButton) {
    dom.inventoryAddTargetButton.addEventListener("click", () => guard(() => {
      const assetNo = dom.inventoryAddAssetNo ? String(dom.inventoryAddAssetNo.value || "").trim() : "";
      if (!assetNo) {
        setText(dom.inventoryMessage, "対象に追加する資産番号を入力してください。");
        return;
      }
      return sendInventory("inventory.addTarget", { runId: selectedRunId, assetNo });
    }, dom.inventoryAddTargetButton, "対象に追加しています。", dom.inventoryMessage));
  }
  if (dom.inventoryGoListToAdd) {
    dom.inventoryGoListToAdd.addEventListener("click", () => {
      if (!activeInventory && selectedRunId) {
        const run = inventoryRunRows.find((item) => item.runId === selectedRunId);
        if (run && run.status === "OPEN") {
          activeInventory = { runId: run.runId, name: run.name || "実施中の棚卸し" };
        }
      }
      if (!activeInventory) {
        setText(dom.inventoryMessage, "実施中の棚卸しがありません。");
        return;
      }
      applyUntargetedFilter(activeInventory.runId, activeInventory.name);
      return go("/assets");
    });
  }
  if (dom.showUntargetedOnlyButton) {
    dom.showUntargetedOnlyButton.addEventListener("click", () => guard(async () => {
      if (!activeInventory) {
        setText(dom.listMessage, "実施中の棚卸しがありません。");
        return;
      }
      applyUntargetedFilter(activeInventory.runId, activeInventory.name);
      await openList();
    }, dom.showUntargetedOnlyButton, "未対象だけ読み込んでいます。", dom.listMessage));
  }
  if (dom.clearUntargetedFilterButton) {
    dom.clearUntargetedFilterButton.addEventListener("click", () => guard(async () => {
      clearUntargetedFilter();
      await openList();
    }, dom.clearUntargetedFilterButton, "一覧を読み込んでいます。", dom.listMessage));
  }
  if (dom.addSelectedToInventoryButton) {
    dom.addSelectedToInventoryButton.addEventListener("click", () => guard(async () => {
      if (selectedAssets.size === 0) {
        setText(dom.listMessage, "資産を選択してください。");
        return;
      }
      await addAssetsToActiveInventory([...selectedAssets], dom.bulkResult || dom.listMessage);
    }, dom.addSelectedToInventoryButton, "対象に追加しています。", dom.listMessage));
  }
  if (dom.addToInventoryButton) {
    dom.addToInventoryButton.addEventListener("click", () => guard(async () => {
      const ids = pendingInventoryAssetIds.length
        ? pendingInventoryAssetIds
        : (asset && asset.assetId ? [asset.assetId] : []);
      const ok = await addAssetsToActiveInventory(ids, dom.formResult);
      if (ok) {
        syncAddTargetUi();
      }
    }, dom.addToInventoryButton, "対象に追加しています。", dom.formResult));
  }
  if (dom.inventoryDeleteButton) {
    dom.inventoryDeleteButton.addEventListener("click", () => {
      const run = inventoryRunRows.find((item) => item.runId === selectedRunId);
      const name = run ? run.name : "この期間";
      const accepted = askConfirm(`「${name}」を削除します。開始前で、対象も確認履歴も無い期間だけ削除できます。実施中と終了済みは削除できません。削除しますか？`);
      if (!accepted) {
        setText(dom.inventoryMessage, "削除を取り消しました。");
        return;
      }
      return guard(() => sendInventory("inventory.delete", { runId: selectedRunId }), dom.inventoryDeleteButton, "開始前の期間を削除しています。", dom.inventoryMessage);
    });
  }
  if (dom.inventoryResend) {
    dom.inventoryResend.addEventListener("click", () => {
      if (!inventoryMutation || !inventoryMutation.action) {
        return;
      }
      return guard(() => sendInventory(inventoryMutation.action, inventoryMutation.payload), dom.inventoryResend, "同じ要求を再送しています。", dom.inventoryMessage);
    });
  }
  if (dom.inventoryDiscard) {
    dom.inventoryDiscard.addEventListener("click", () => {
      setText(dom.inventoryMessage, "結果が不明な要求は破棄しません。同じ内容で再送してください。");
    });
  }
  if (dom.inventoryRefresh) {
    dom.inventoryRefresh.addEventListener("click", () => guard(async () => {
      const runId = selectedRunId;
      if (!runId) {
        return;
      }
      const token = viewToken;
      const progress = await callApi("inventory.progress", { runId });
      if (!viewCurrent(token) || selectedRunId !== runId) {
        return;
      }
      if (progress.outcome !== "success" || !progress.data || !progress.data.run || progress.data.run.runId !== runId) {
        setText(dom.inventoryMessage, `${outcomeMessage(progress) || "進捗を取得できませんでした。"} 再取得を押してください。`);
        if (dom.inventoryRetry) {
          dom.inventoryRetry.hidden = false;
        }
        return;
      }
      const applied = await loadAgreedInventory(token, runId, progress.data);
      if (!viewCurrent(token) || selectedRunId !== runId) {
        return;
      }
      if (!applied.ok) {
        showInventoryRetry(applied.message || "集計と明細が一致しません。再取得してください。");
        return;
      }
      progress.data.fetchedAt = applied.fetchedAt;
      paintInventoryDetail(progress.data, applied.unchecked, applied.checked, applied.history, applied.fetchedAt);
      setText(dom.inventoryMessage, "進捗と明細を同じ時点で取得しました。");
    }, dom.inventoryRefresh, "進捗を更新しています。", dom.inventoryMessage));
  }
  if (dom.inventoryRetry) {
    dom.inventoryRetry.addEventListener("click", () => {
      if (!selectedRunId) {
        return;
      }
      screenCache.inventory.delete(selectedRunId);
      return press(dom.inventoryRetry, () => openInventory(selectedRunId), "期間を読み込んでいます。");
    });
  }
  if (dom.forgotButton) {
    dom.forgotButton.addEventListener("click", () => guard(async () => {
      if (!apiEndpoint) {
        setText(dom.loginMessage, "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
        return;
      }
      try {
        const request = createApiRequest({ action: "auth.requestPasswordReset", payload: {} });
        const result = await postApiRequest({
          endpoint: apiEndpoint,
          request,
          fetchImpl: options.fetchImpl,
          timeoutMs: 30000,
        });
        setText(dom.loginMessage, result.outcome === "success"
          ? "登録済みの通知先へ案内を送りました。届かない場合は、システム所有者に連絡してください。"
          : result.error && result.error.code === "INTERNAL_ERROR"
            ? "メールを送れませんでした。GASの実行アカウントでメール送信の権限を許可してください。"
            : outcomeMessage(result));
      } catch {
        setText(dom.loginMessage, outcomeMessage({ outcome: "unknown" }));
      }
    }, dom.forgotButton, "再設定の案内を送っています。", dom.loginMessage));
  }
  if (dom.resetButton) {
    dom.resetButton.addEventListener("click", () => guard(async () => {
      if (!resetToken || !apiEndpoint) {
        dom.resetPassword.value = "";
        dom.resetConfirm.value = "";
        setText(dom.resetMessage, "再設定リンクが無効です。もう一度申請してください。");
        return;
      }
      const checked = validateNewPassword({ next: dom.resetPassword.value, confirm: dom.resetConfirm.value });
      dom.resetPassword.value = "";
      dom.resetConfirm.value = "";
      if (!checked.ok) {
        setText(dom.resetMessage, checked.message);
        return;
      }
      const token = resetToken;
      resetToken = "";
      try {
        const request = createApiRequest({
          action: "auth.confirmPasswordReset",
          payload: { resetToken: token, newPassword: checked.value },
        });
        const result = await postApiRequest({
          endpoint: apiEndpoint,
          request,
          fetchImpl: options.fetchImpl,
          timeoutMs: 30000,
        });
        if (result.outcome === "success") {
          showLogin("パスワードを設定しました。ログインしてください。");
          return;
        }
        resetToken = token;
        setText(dom.resetMessage, outcomeMessage(result));
      } catch {
        resetToken = token;
        setText(dom.resetMessage, outcomeMessage({ outcome: "unknown" }));
      }
    }, dom.resetButton, "パスワードを設定しています。", dom.resetMessage));
  }
  if (dom.resetBackButton) {
    dom.resetBackButton.addEventListener("click", () => showLogin(""));
  }
  if (dom.changePasswordButton) {
    dom.changePasswordButton.addEventListener("click", () => guard(async () => {
      const checked = validatePasswordChange({
        current: dom.currentPassword.value,
        next: dom.newPassword.value,
        confirm: dom.confirmPassword.value,
      });
      dom.currentPassword.value = "";
      dom.newPassword.value = "";
      dom.confirmPassword.value = "";
      if (!checked.ok) {
        setText(dom.settingsMessage, checked.message);
        return;
      }
      const result = await callApi("admin.changePassword", checked.payload);
      if (result.outcome === "success") {
        clearLocalSession();
        setText(dom.loginMessage, "パスワードを変更しました。再度ログインしてください。");
        return;
      }
      setText(dom.settingsMessage, outcomeMessage(result));
    }, dom.changePasswordButton, "パスワードを変更しています。", dom.settingsMessage));
  }
  if (dom.changePinButton) {
    dom.changePinButton.addEventListener("click", () => guard(async () => {
      const checked = validatePinChange({ next: dom.newPin.value, confirm: dom.confirmPin.value });
      dom.newPin.value = "";
      dom.confirmPin.value = "";
      if (!checked.ok) {
        setText(dom.settingsMessage, checked.message);
        return;
      }
      const result = await callApi("admin.changeWorkerPin", checked.payload);
      setText(dom.settingsMessage, result.outcome === "success"
        ? "作業者PINを変更しました。作業者はログインし直してください。"
        : outcomeMessage(result));
    }, dom.changePinButton, "PINを変更しています。", dom.settingsMessage));
  }
  if (dom.revokeButton) {
    dom.revokeButton.addEventListener("click", () => guard(async () => {
      const result = await callApi("admin.revokeSessions", {});
      if (result.outcome === "success") {
        clearLocalSession();
        setText(dom.loginMessage, "すべてのセッションを失効しました。再度ログインしてください。");
        return;
      }
      setText(dom.settingsMessage, outcomeMessage(result));
    }, dom.revokeButton, "セッションを失効しています。", dom.settingsMessage));
  }
  dom.searchButton.addEventListener("click", async () => {
    if (dom.searchButton.disabled) {
      return;
    }
    dom.searchButton.disabled = true;
    markBusy(dom.searchButton, true);
    showStatus("一覧を読み込んでいます。");
    try {
      listState = searchFilters(readFilters());
      await openList();
    } finally {
      dom.searchButton.disabled = false;
      markBusy(dom.searchButton, false);
      showStatus("");
    }
  });
  dom.pagePrev.addEventListener("click", async () => {
    if (listState.page <= 1 || dom.pagePrev.disabled) {
      return;
    }
    listState = { ...listState, page: listState.page - 1 };
    await press(dom.pagePrev, () => openList(), "一覧を読み込んでいます。");
    dom.pagePrev.disabled = listState.page <= 1;
    dom.pageNext.disabled = listState.page * PAGE_SIZE >= listTotal;
  });
  dom.pageNext.addEventListener("click", async () => {
    if (listState.page * PAGE_SIZE >= listTotal || dom.pageNext.disabled) {
      return;
    }
    listState = { ...listState, page: listState.page + 1 };
    await press(dom.pageNext, () => openList(), "一覧を読み込んでいます。");
    dom.pagePrev.disabled = listState.page <= 1;
    dom.pageNext.disabled = listState.page * PAGE_SIZE >= listTotal;
  });
  dom.filters.categoryId.addEventListener("change", () => refreshFilterMasters());
  dom.category.addEventListener("change", () => {
    refreshFormMasters({ itemTypeId: "" });
  });
  dom.location.addEventListener("change", () => refreshFormMasters());
  dom.unknown.addEventListener("change", () => {
    const unknown = dom.unknown.checked === true;
    dom.date.disabled = unknown;
    dom.month.disabled = unknown;
    if (unknown) {
      dom.date.value = "";
      dom.month.value = "";
    }
  });
  dom.saveButton.addEventListener("click", () => guard(save, dom.saveButton, "登録しています。", dom.formResult));
  dom.discardButton.addEventListener("click", () => {
    setText(dom.notice, "結果が不明な要求は破棄しません。同じ内容で再送してください。");
    refreshMutationButtons();
  });
  dom.reloadButton.addEventListener("click", () => guard(async () => {
    if (!asset) {
      return;
    }
    mutation = null;
    screenCache.details.delete(asset.assetId);
    await openEdit(asset.assetId);
  }, dom.reloadButton, "資産を読み込んでいます。", dom.formResult));
  dom.openQrButton.addEventListener("click", () => press(dom.openQrButton, () => go(`/assets/${asset.assetId}/print`), "QRを準備しています。"));
  dom.printButton.addEventListener("click", () => {
    if (options.print) {
      options.print();
      return;
    }
    window.print();
  });
  dom.backDetailButton.addEventListener("click", () => press(dom.backDetailButton, () => go(`/assets/${printAssetId}`), "資産を読み込んでいます。"));

  if (options.documentTarget) {
    options.documentTarget.addEventListener("visibilitychange", () => {
      if (options.documentTarget.visibilityState === "visible" && !dom.app.hidden) {
        const session = client().currentSession();
        if (!session || session.role !== "ADMIN") {
          expireSession("認証期限が切れています。再度ログインしてください。");
          return;
        }
        scheduleSessionExpiry();
      }
    });
  }

  showLogin("");
  const ready = boot();

  function browserLocation() {
    if (options.location) {
      return options.location;
    }
    const live = typeof location !== "undefined" ? location : null;
    if (live && typeof live.hostname === "string") {
      return {
        hostname: live.hostname,
        search: live.search || "",
        hash: options.hash != null ? options.hash : (live.hash || ""),
      };
    }
    return { hostname: "127.0.0.1", search: "", hash: options.hash || "" };
  }

  async function boot() {
    const locationLike = browserLocation();
    let resolved = { ok: false, code: "UNSET" };
    if (options.endpoint || options.loadConfig) {
      const config = options.loadConfig
        ? await options.loadConfig()
        : { development: { apiUrl: options.endpoint }, production: { apiUrl: options.endpoint } };
      resolved = resolveConfiguredEndpoint(config, locationLike);
    } else {
      try {
        const response = await fetch("config/endpoints.json", { cache: "no-store" });
        resolved = response.ok
          ? resolveConfiguredEndpoint(await response.json(), locationLike)
          : { ok: false, code: "UNSET" };
      } catch {
        resolved = { ok: false, code: "UNSET" };
      }
    }
    apiEndpoint = resolved.ok ? resolved.value : "";
    const media = options.matchMedia || (typeof matchMedia === "function" ? matchMedia : null);
    const narrow = media ? media("(max-width: 800px)").matches : false;
    if (narrow) {
      if (dom.filterPanel) {
        dom.filterPanel.open = false;
      }
      if (dom.inventoryCreatePanel) {
        dom.inventoryCreatePanel.open = false;
      }
    }
    const reset = readResetHash(locationLike.hash || "");
    if (reset.token) {
      resetToken = reset.token;
      if (options.setHash) {
        options.setHash("/reset");
      } else if (typeof history !== "undefined" && history.replaceState) {
        history.replaceState(null, "", `${location.pathname}${location.search}#/reset`);
      }
      if (dom.loginForm) {
        dom.loginForm.hidden = true;
      }
      if (dom.resetForm) {
        dom.resetForm.hidden = false;
      }
      if (!apiEndpoint && dom.resetMessage) {
        setText(dom.resetMessage, resolved.code === "QUERY_OVERRIDE"
          ? "URLの指定で接続先を変えることはできません。"
          : "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
      }
      return;
    }
    if (!apiEndpoint) {
      showLogin(resolved.code === "QUERY_OVERRIDE"
        ? "URLの指定で接続先を変えることはできません。"
        : "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
      if (dom.loginButton) {
        dom.loginButton.disabled = true;
      }
      return;
    }
    let expired = false;
    const raw = options.storage.getItem(SESSION_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        expired = typeof parsed.expiresAt === "string" && Date.parse(parsed.expiresAt) <= clock();
      } catch {
        expired = false;
      }
    }
    const session = client().currentSession();
    if (!session || session.role !== "ADMIN") {
      clearPending(options.storage);
      showLogin(expired
        ? "認証期限が切れています。再度ログインしてください。"
        : (session ? "管理者の画面です。作業者のセッションでは開けません。" : ""));
      return;
    }
    const confirmed = await client().confirmSession();
    if (confirmed.outcome !== "success" || !confirmed.data || confirmed.data.role !== "ADMIN") {
      showLogin(outcomeMessage(confirmed));
      return;
    }
    showShell();
    recoverPending(options.storage, pendingScope(), clock());
    await openRoute(locationLike.hash || "#/dashboard");
  }

  function rememberedAsset(assetId) {
    return selectedAssetInfo.get(assetId)
      || knownAssets.get(assetId)
      || lastListItems.find((row) => row.assetId === assetId)
      || null;
  }

  async function applyBulkEdit() {
    const locationId = dom.bulkLocation ? dom.bulkLocation.value : "";
    const condition = dom.bulkCondition ? dom.bulkCondition.value : "";
    if (!locationId && !condition) {
      setText(dom.listMessage, "変更する保管場所か状態を選んでください。");
      return;
    }
    const assetIds = [];
    for (const assetId of selectedAssets) {
      const item = rememberedAsset(assetId);
      if (!item || !item.version) {
        setText(dom.listMessage, "選択した資産の版が分かりません。一覧を読み直してください。");
        return;
      }
      assetIds.push({ assetId, expectedVersion: item.version });
    }
    if (assetIds.length === 0) {
      setText(dom.listMessage, "資産を選択してください。");
      return;
    }
    const payload = { assetIds };
    if (locationId) {
      payload.locationId = locationId;
    }
    if (condition) {
      payload.condition = condition;
    }
    const started = beginTracked("asset.updateMany", payload, "selection");
    if (!started.ok) {
      setText(dom.listMessage, blockedMessage(started));
      return;
    }
    const result = await callApi("asset.updateMany", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (settled === "unknown") {
      setText(dom.listMessage, "一括変更の結果が不明です。同じ選択のまま、もう一度変更すると同じ要求を照合します。");
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.listMessage, outcomeMessage(result));
      return;
    }
    const succeeded = result.data.succeeded || [];
    const failed = result.data.failed || [];
    const failedText = failed.map((item) => {
      const known = rememberedAsset(item.assetId);
      const reason = outcomeMessage({ outcome: "business_error", error: { code: item.code } });
      return `${known && known.assetNo ? known.assetNo : "番号不明"} ${reason}`;
    }).join("、");
    bulkNotice = `変更できた資産 ${succeeded.length}件。失敗 ${failed.length}件。${failedText}`;
    setText(dom.bulkResult || dom.listMessage, bulkNotice);
    clearFetched();
    await openList();
  }

  async function openMasters() {
    const token = beginView();
    showOnly("masters");
    setText(dom.pageTitle, "マスタ");
    if (!await ensureMasters()) {
      return;
    }
    if (!viewCurrent(token) || !dom.masterList) {
      return;
    }
    if (dom.masterCategory) {
      fillSelect(dom.masterCategory, categoryChoices(masters.categories, "", false), "categoryId", dom.masterCategory.value, "選択してください");
    }
    renderMasterList();
  }

  function renderMasterList() {
    const rows = [];
    for (const category of masters.categories) {
      rows.push(masterRow("category", category.categoryId, `カテゴリ ${category.code} ${category.name}`, category.enabled));
    }
    for (const itemType of masters.itemTypes) {
      rows.push(masterRow("itemType", itemType.itemTypeId, `品目 ${itemType.code} ${itemType.name}`, itemType.enabled));
    }
    for (const location of masters.locations) {
      rows.push(masterRow("location", location.locationId, `保管場所 ${location.name}`, location.enabled));
    }
    replace(dom.masterList, ...rows);
  }

  function masterRow(entity, id, label, enabled) {
    const row = createElement("div");
    const text = createElement("span");
    text.textContent = `${label} ${enabled ? "有効" : "無効"}`;
    const button = createElement("button");
    button.type = "button";
    button.textContent = enabled ? "無効化" : "再有効化";
    button.addEventListener("click", () => guard(() => updateMaster(entity, id, { enabled: !enabled }), button, enabled ? "無効化しています。" : "再有効化しています。", dom.masterMessage));
    const nameInput = createElement("input");
    nameInput.value = "";
    const rename = createElement("button");
    rename.type = "button";
    rename.textContent = "名前を変更";
    rename.addEventListener("click", () => guard(() => updateMaster(entity, id, { name: nameInput.value }), rename, "名前を変更しています。", dom.masterMessage));
    const remove = createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = "削除";
    remove.addEventListener("click", () => {
      const accepted = askConfirm(`「${label}」を削除します。未使用の項目だけ削除できます。資産や履歴で使われている場合は削除せず、無効化を使います。削除しますか？`);
      if (!accepted) {
        setText(dom.masterMessage, "削除を取り消しました。");
        return;
      }
      return guard(() => deleteMaster(entity, id), remove, "削除しています。", dom.masterMessage);
    });
    row.className = "master-row";
    row.appendChild(text);
    row.appendChild(nameInput);
    row.appendChild(rename);
    row.appendChild(button);
    row.appendChild(remove);
    return row;
  }

  async function deleteMaster(entity, id) {
    const started = beginTracked("master.delete", { entity, id }, id);
    if (!started.ok) {
      setText(dom.masterMessage, blockedMessage(started));
      return;
    }
    const result = await callApi("master.delete", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (settled === "unknown") {
      setText(dom.masterMessage, "削除の結果が不明です。同じ項目でもう一度削除すると、同じ要求を照合します。");
      return;
    }
    setText(dom.masterMessage, result.outcome === "success" ? "削除しました。" : outcomeMessage(result));
    if (result.outcome === "success") {
      masters = null;
      clearFetched();
      await openMasters();
    }
  }

  async function createMaster() {
    const entity = dom.masterEntity ? dom.masterEntity.value : "";
    const name = dom.masterName ? dom.masterName.value.trim() : "";
    if (!name) {
      setText(dom.masterMessage, "名前を入力してください。");
      return;
    }
    const payload = { entity, name };
    if (entity === "itemType") {
      payload.categoryId = dom.masterCategory ? dom.masterCategory.value : "";
    }
    if (entity === "location" && dom.masterDetail && dom.masterDetail.checked) {
      payload.allowDetail = true;
    }
    const started = beginTracked("master.create", payload, `${payload.entity}:${payload.name}`);
    if (!started.ok) {
      setText(dom.masterMessage, blockedMessage(started));
      return;
    }
    const result = await callApi("master.create", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (settled === "unknown") {
      setText(dom.masterMessage, "追加の結果が不明です。同じ名前でもう一度追加すると、同じ要求を照合します。");
      return;
    }
    setText(dom.masterMessage, result.outcome === "success" ? "追加しました。" : outcomeMessage(result));
    if (result.outcome === "success") {
      masters = null;
      clearFetched();
      await openMasters();
    }
  }

  async function updateMaster(entity, id, changes) {
    const payload = { entity, id };
    if (typeof changes.enabled === "boolean") {
      payload.enabled = changes.enabled;
    }
    if (changes.name && changes.name.trim()) {
      payload.name = changes.name.trim();
    }
    const started = beginTracked("master.update", payload, id);
    if (!started.ok) {
      setText(dom.masterMessage, blockedMessage(started));
      return;
    }
    const result = await callApi("master.update", started.payload, started.requestId);
    const settled = finishTracked(started, result);
    if (settled === "stale") return;
    if (settled === "unknown") {
      setText(dom.masterMessage, "更新の結果が不明です。同じ内容でもう一度更新すると、同じ要求を照合します。");
      return;
    }
    setText(dom.masterMessage, result.outcome === "success" ? "更新しました。" : outcomeMessage(result));
    if (result.outcome === "success") {
      masters = null;
      clearFetched();
      await openMasters();
    }
  }

  return { ready, setText, renderUrl };
}

if (typeof document !== "undefined" && document.getElementById("login-view")) {
  bindAdminPage(collectAdminDom(document), {
    storage: sessionStorage,
    fetchImpl: globalThis.fetch.bind(globalThis),
    qrcode: globalThis.qrcode,
  });
}
