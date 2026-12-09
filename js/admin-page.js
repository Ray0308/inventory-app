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
  SUMMARY_UNAVAILABLE,
  buildListPayload,
  categoryChoices,
  displayUrl,
  filterItemTypes,
  formatTimestamp,
  itemTypeChoices,
  loadAssetSummary,
  locationChoices,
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
    inventoryDeleteButton: byId("inventory-delete-button"),
    inventoryUnchecked: byId("inventory-unchecked"),
    inventoryChecked: byId("inventory-checked"),
    inventoryHistory: byId("inventory-history"),
    inventoryMessage: byId("inventory-message"),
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
    listBody: byId("list-body"),
    listMessage: byId("list-message"),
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
  let mode = "create";
  let mutation = null;
  let inventoryMutation = null;
  let selectedRunId = "";
  const selectedAssets = new Set();
  let disposalAsset = null;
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

  function clearAuthenticatedState() {
    viewToken += 1;
    asset = null;
    printAssetId = "";
    selectedRunId = "";
    disposalAsset = null;
    mutation = null;
    inventoryMutation = null;
    clearFetched();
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

  function showOnly(name) {
    for (const [key, view] of Object.entries(dom.views)) {
      if (view) {
        view.hidden = key !== name;
      }
    }
  }

  function showLogin(message) {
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
    options.storage.removeItem(SESSION_KEY);
    clearAuthenticatedState();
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

  function showStatus(label) {
    if (!dom.loading) {
      return;
    }
    dom.loading.hidden = !label;
    setText(dom.loading, label || "");
  }

  async function guard(work, button, label, messageNode) {
    if (button && button.disabled) {
      return false;
    }
    const statusText = label || "処理しています。";
    if (button) {
      button.disabled = true;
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
    if (result.outcome === "business_error" && result.error && (result.error.code === "UNAUTHENTICATED" || result.error.code === "FORBIDDEN")) {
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
    };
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

  function paintDashboard(summary, progress) {
    const active = progress.outcome === "success" && progress.data ? progress.data.active : null;
    if (!active) {
      setText(dom.dashboardNote, progress.outcome === "success" ? "実施中の棚卸しはありません。" : "棚卸し進捗を取得できません。");
      if (dom.inventoryProgress) {
        setText(dom.inventoryProgress, "");
      }
    } else if (active.targetCount === 0 || active.progressRate == null) {
      setText(dom.dashboardNote, `実施中の棚卸し「${active.run.name}」は対象がありません。`);
    } else {
      setText(dom.dashboardNote, `実施中の棚卸し「${active.run.name}」`);
      if (dom.inventoryProgress) {
        setText(dom.inventoryProgress, `対象${active.targetCount} 確認済み${active.checkedCount} 未確認${active.uncheckedCount} 進捗${active.progressRate}%`);
      }
    }
    setText(dom.stats.registered, summary.registered);
    setText(dom.stats.active, summary.active);
    if (dom.stats.disposed) {
      setText(dom.stats.disposed, summary.disposed);
    }
    for (const key of ["A", "B", "C", "D", "F"]) {
      setText(dom.stats[key], summary.conditions[key]);
    }
  }

  async function openDashboard() {
    const token = beginView();
    showOnly("dashboard");
    setText(dom.pageTitle, "ダッシュボード");
    if (screenCache.dashboard) {
      paintDashboard(screenCache.dashboard.summary, screenCache.dashboard.progress);
      return;
    }
    setText(dom.dashboardNote, "読み込んでいます。");
    const [summary, progress] = await Promise.all([
      loadAssetSummary((page) => callApi("asset.list", { page, pageSize: PAGE_SIZE })),
      callApi("inventory.progress", {}),
    ]);
    if (!viewCurrent(token)) {
      return;
    }
    if (!summary.ok) {
      setText(dom.dashboardNote, SUMMARY_UNAVAILABLE);
      for (const node of Object.values(dom.stats)) {
        setText(node, "");
      }
      return;
    }
    if (progress.outcome === "success") {
      screenCache.dashboard = { summary, progress };
    }
    paintDashboard(summary, progress);
  }

  function renderList(data) {
    listTotal = data.total;
    setText(dom.listMessage, data.total === 0 ? LIST_EMPTY : "");
    const rows = data.items.map((item) => {
      knownAssets.set(item.assetId, item);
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
      button.addEventListener("click", () => go(`/assets/${item.assetId}`));
      action.appendChild(button);
      const box = createElement("input");
      box.type = "checkbox";
      box.checked = selectedAssets.has(item.assetId);
      box.addEventListener("change", () => {
        if (box.checked) {
          selectedAssets.add(item.assetId);
        } else {
          selectedAssets.delete(item.assetId);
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
        setText(dom.listMessage, "マスタを取得できないため、一覧を表示しません。");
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
      return;
    }
    setText(dom.listMessage, "読み込んでいます。");
    const result = await callApi("asset.list", built.payload);
    if (!viewCurrent(token)) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.listMessage, LIST_FAILED);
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

  function clearForm() {
    asset = null;
    mutation = null;
    for (const field of [dom.category, dom.itemType, dom.name, dom.location, dom.detail, dom.condition, dom.acquisition, dom.date, dom.month, dom.source, dom.url, dom.note]) {
      field.value = "";
    }
    dom.unknown.checked = false;
    dom.date.disabled = false;
    dom.month.disabled = false;
    dom.readonlyBlock.hidden = true;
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
    clearForm();
  }

  function showAssetDetail(data) {
    mutation = null;
    fillForm(data.asset);
    if (dom.attachmentPanel) {
      dom.attachmentPanel.hidden = false;
      renderAttachments(data.attachments || []);
    }
    if (data.asset.lifecycle === "DISPOSED") {
      dom.saveButton.disabled = true;
      setText(dom.formResult, "廃棄済みの資産は編集できません。");
    }
    dom.openQrButton.hidden = false;
    setText(dom.formResult, "");
    showErrors({});
    refreshMutationButtons();
  }

  async function openEdit(assetId) {
    const token = beginView();
    mode = "edit";
    showOnly("form");
    setText(dom.pageTitle, "資産の詳細");
    if (!await ensureMasters()) {
      return;
    }
    if (!viewCurrent(token)) {
      return;
    }
    const cached = screenCache.details.get(assetId);
    if (cached) {
      showAssetDetail(cached);
      return;
    }
    setText(dom.formResult, "読み込んでいます。");
    const result = await callApi("asset.detail", { assetId });
    if (!viewCurrent(token)) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.alert, outcomeMessage(result) || "資産が見つかりません。");
      return;
    }
    screenCache.details.set(assetId, result.data);
    knownAssets.set(assetId, result.data.asset);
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

  async function openSettings() {
    const token = beginView();
    showOnly("settings");
    setText(dom.pageTitle, "システム設定");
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

  function textLine(text) {
    const node = (options.createElement || document.createElement).call(document, "p");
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

  async function sendInventory(action, payload) {
    const decision = resendDecision(inventoryMutation, payload);
    if (decision.code === "PAYLOAD_CHANGED") {
      setText(dom.inventoryMessage, "結果が不明、または復旧待ちの内容と入力が違います。同じ要求では送れません。");
      return;
    }
    const requestId = decision.ok ? decision.requestId : nextRequestId();
    inventoryMutation = { status: "sending", requestId, payload };
    const result = await callApi(action, payload, requestId);
    if (result.outcome === "success") {
      inventoryMutation = { status: "success", requestId, payload };
      screenCache.inventory.clear();
      const done = {
        "inventory.create": "期間を作成しました。状態は開始前です。開始するまで作業者は確認できません。",
        "inventory.start": "棚卸しを開始しました。作業者が確認できます。",
        "inventory.close": "棚卸しを終了しました。履歴は残しています。",
        "inventory.delete": "開始前の期間を削除しました。",
      };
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
    inventoryMutation = {
      status: result.outcome === "unknown" || (result.error && result.error.code === "REPAIR_REQUIRED") ? result.outcome === "unknown" ? "unknown" : "error" : "error",
      requestId,
      payload,
      error: result.error,
    };
    if (result.outcome !== "unknown" && !(result.error && result.error.code === "REPAIR_REQUIRED")) {
      inventoryMutation = null;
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
        return work();
      }
      return guard(work, button, statusLabel, dom.inventoryMessage);
    });
    return button;
  }

  function paintInventoryRuns() {
    replace(dom.inventoryRuns);
    const table = createElement("table");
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
        ops.appendChild(inventoryAction("削除", "danger", () => sendInventory("inventory.delete", { runId: run.runId }), "開始前の期間を削除しています。"));
      }
      if (run.status === "OPEN") {
        ops.appendChild(inventoryAction("終了へ", "secondary", () => go(`/inventory/${run.runId}`)));
      }
      row.appendChild(ops);
      body.appendChild(row);
    }
    table.appendChild(head);
    table.appendChild(body);
    dom.inventoryRuns.appendChild(table);
  }

  function paintInventoryDetail(current, unchecked, checked, history) {
    dom.inventoryDetail.hidden = false;
    const rate = current.progressRate == null ? "対象なし" : `${current.progressRate}%`;
    setText(dom.inventorySummary, `${current.run.name}　状態 ${runStatusLabel(current.run.status)}　対象 ${current.targetCount}　確認済み ${current.checkedCount}　未確認 ${current.uncheckedCount}　進捗 ${rate}`);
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
    replace(dom.inventoryUnchecked, ...linesFor(unchecked));
    replace(dom.inventoryChecked, ...linesFor(checked));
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
      setText(dom.inventoryMessage, "期間は更新できましたが、一覧の取得に失敗しました。内容を見る、をもう一度押してください。");
      return;
    }
    replace(dom.inventoryUnchecked, ...linesFor(unchecked));
    replace(dom.inventoryChecked, ...linesFor(checked));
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
    const key = selectedRunId;
    const loadingLabel = "期間を読み込んでいます。";
    const cached = screenCache.inventory.get(key);
    if (cached) {
      inventoryRunRows = (cached.listed.data && cached.listed.data.runs) || [];
      paintInventoryRuns();
      if (!selectedRunId) {
        dom.inventoryDetail.hidden = true;
        return;
      }
      paintInventoryDetail(cached.progress.data, cached.unchecked, cached.checked, cached.history);
      return;
    }
    setText(dom.inventoryMessage, loadingLabel);
    try {
      const listed = await callApi("inventory.progress", {});
      if (!viewCurrent(token)) {
        return;
      }
      if (listed.outcome !== "success" || !listed.data) {
        setText(dom.inventoryMessage, `${outcomeMessage(listed)} 期間一覧を、もう一度開き直してください。`);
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
      const progress = listed.data.active && listed.data.active.run && listed.data.active.run.runId === selectedRunId
        ? { outcome: "success", data: listed.data.active }
        : await callApi("inventory.progress", { runId: selectedRunId });
      if (!viewCurrent(token)) {
        return;
      }
      if (progress.outcome !== "success" || !progress.data) {
        setText(dom.inventoryMessage, `${outcomeMessage(progress)} 内容を見る、をもう一度押してください。`);
        return;
      }
      const [unchecked, checked, history] = await Promise.all([
        callApi("inventory.targets", { runId: selectedRunId, view: "unchecked" }),
        callApi("inventory.targets", { runId: selectedRunId, view: "checked" }),
        callApi("inventory.history", { runId: selectedRunId }),
      ]);
      if (!viewCurrent(token)) {
        return;
      }
      if (unchecked.outcome === "success" && checked.outcome === "success" && history.outcome === "success") {
        screenCache.inventory.set(key, { listed, progress, unchecked, checked, history });
      }
      paintInventoryDetail(progress.data, unchecked, checked, history);
      setText(dom.inventoryMessage, "");
    } finally {
      if (dom.inventoryMessage && dom.inventoryMessage.textContent === loadingLabel) {
        setText(dom.inventoryMessage, "");
      }
    }
  }

  function linesFor(result) {
    if (!result || result.outcome !== "success" || !result.data) {
      return [textLine(outcomeMessage(result))];
    }
    if (result.data.items.length === 0) {
      return [textLine("該当なし")];
    }
    return result.data.items.map((item) => {
      const button = (options.createElement || document.createElement).call(document, "button");
      button.type = "button";
      button.textContent = `${item.assetNo} ${item.name} ${item.checked ? item.latestCondition : "未確認"}`;
      button.addEventListener("click", async () => {
        const token = viewToken;
        const history = await callApi("inventory.history", { runId: selectedRunId, assetId: item.assetId });
        if (token !== viewToken) {
          return;
        }
        replace(dom.inventoryHistory, ...(history.data && history.data.items ? history.data.items : []).map((entry) => textLine(`${entry.createdAt} ${entry.condition} ${entry.note || ""}`)));
      });
      return button;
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
    if (!asset || !input || !input.files || !input.files[0]) {
      setText(dom.formResult, "ファイルを選択してください。");
      return;
    }
    const result = await callApi("attachment.upload", {
      assetId: asset.assetId,
      kind,
      mimeType,
      fileName: input.files[0].name,
      contentBase64: await fileToBase64(input.files[0]),
    });
    if (result.outcome !== "success") {
      setText(dom.formResult, outcomeMessage(result) || "アップロードに失敗しました。同じファイルで再送してください。");
      return;
    }
    input.value = "";
    clearFetched();
    await openEdit(asset.assetId);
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
      const lifeLabel = { ACTIVE: "有効", DELETED: "削除済み" };
      button.textContent = `${kindLabel[item.kind] || "添付"} ${item.originalName || ""} ${lifeLabel[item.lifecycle] || ""}`.trim();
      button.addEventListener("click", async () => {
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
          return;
        }
        const binary = atob(result.data.contentBase64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }
        const url = URL.createObjectURL(new Blob([bytes], { type: safeMime }));
        window.open(url, "_blank", "noopener");
      });
      return button;
    });
    replace(dom.attachmentList, ...(buttons.length ? buttons : [textLine("添付なし")]));
  }

  async function openBulkPrint() {
    const payloads = qrPayloads([...selectedAssets]);
    if (!dom.printSheet || payloads.length === 0) {
      setText(dom.notice, "印刷する資産を選択してください。");
      return;
    }
    const token = beginView();
    showOnly("print");
    setText(dom.pageTitle, `QRラベル ${payloads.length}件`);
    replace(dom.printSheet);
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
    }
  }

  async function openDisposal() {
    if (!dom.disposalPlanned) {
      return;
    }
    const token = beginView();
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
          disposalAsset = item;
          dom.disposalForm.hidden = false;
          setText(dom.disposalTarget, `${item.assetNo} ${item.name}`);
          dom.disposalConfirm.checked = false;
        });
      }
      return button;
    });
  }

  async function completeDisposal() {
    if (!disposalAsset) {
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
    const result = await callApi("disposal.complete", payload);
    setText(dom.disposalMessage, result.outcome === "success" ? "廃棄完了として記録しました。" : outcomeMessage(result));
    if (result.outcome === "success") {
      disposalAsset = null;
      dom.disposalForm.hidden = true;
      clearFetched();
      await openDisposal();
    }
  }

  async function openRoute(path) {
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
  }

  async function save() {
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
    const decision = resendDecision(mutation, payload);
    if (decision.code === "PAYLOAD_CHANGED") {
      setText(dom.alert, "結果が不明、または復旧待ちの内容と入力が違います。同じ要求では送れません。");
      return;
    }
    const requestId = decision.ok ? decision.requestId : nextRequestId();
    mutation = { status: "sending", requestId, payload };
    const result = await callApi(mode === "edit" ? "asset.update" : "asset.create", payload, requestId);
    if (result.outcome === "success" && result.data && result.data.asset) {
      mutation = { status: "success", requestId, payload };
      clearFetched();
      const created = result.data.assets && result.data.assets.length > 1
        ? result.data.assets.map((item) => item.asset)
        : [result.data.asset];
      for (const record of created) {
        knownAssets.set(record.assetId, record);
        selectedAssets.add(record.assetId);
      }
      asset = result.data.asset;
      mode = "edit";
      fillForm(asset);
      dom.openQrButton.hidden = false;
      if (dom.quantityWrap) {
        dom.quantityWrap.hidden = true;
      }
      setText(dom.formResult, created.length > 1
        ? `${created.length}件を登録しました。資産番号は ${created.map((record) => record.assetNo).join("、")} です。`
        : `登録内容を保存しました。資産番号は ${asset.assetNo} です。`);
      if (created.length > 1) {
        await openBulkPrint();
      }
      setText(dom.alert, "");
      refreshMutationButtons();
      return;
    }
    mutation = result.outcome === "unknown"
      ? { status: "unknown", requestId, payload }
      : { status: "error", requestId, payload, error: result.error };
    setText(dom.formResult, "");
    setText(dom.alert, outcomeMessage(result));
    refreshMutationButtons();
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
      showStatus("");
    }
    if (entered) {
      await go("/dashboard");
    }
  });

  dom.logoutButton.addEventListener("click", () => guard(async () => {
    const result = await client().logout();
    if (result.outcome !== "success") {
      setText(dom.alert, outcomeMessage(result) || "ログアウトできたとは扱えません。");
      return;
    }
    masters = null;
    asset = null;
    mutation = null;
    clearFetched();
    showLogin("ログアウトしました。");
  }, dom.logoutButton, "ログアウトしています。", dom.alert));

  dom.navDashboard.addEventListener("click", () => go("/dashboard"));
  dom.navAssets.addEventListener("click", () => go("/assets"));
  dom.navNew.addEventListener("click", () => go("/assets/new"));
    if (dom.navSettings) {
      dom.navSettings.addEventListener("click", () => go("/settings"));
    }
    if (dom.navMasters) {
      dom.navMasters.addEventListener("click", () => go("/masters"));
    }
    if (dom.bulkApplyButton) {
      dom.bulkApplyButton.addEventListener("click", () => guard(() => applyBulkEdit(), dom.bulkApplyButton, "選択した資産を変更しています。", dom.listMessage));
    }
    if (dom.masterCreateButton) {
      dom.masterCreateButton.addEventListener("click", () => guard(() => createMaster(), dom.masterCreateButton, "追加しています。", dom.masterMessage));
    }
  if (dom.navInventory) {
    dom.navInventory.addEventListener("click", () => go("/inventory"));
  }
  if (dom.navDisposal) {
    dom.navDisposal.addEventListener("click", () => go("/disposal"));
  }
  if (dom.clearSelectionButton) {
    dom.clearSelectionButton.addEventListener("click", () => {
      selectedAssets.clear();
      if (dom.selectionCount) {
        setText(dom.selectionCount, "0件選択");
      }
      return openList();
    });
  }
  if (dom.printSelectedButton) {
    dom.printSelectedButton.addEventListener("click", () => openBulkPrint());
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
  if (dom.inventoryDeleteButton) {
    dom.inventoryDeleteButton.addEventListener("click", () => guard(() => sendInventory("inventory.delete", { runId: selectedRunId }), dom.inventoryDeleteButton, "開始前の期間を削除しています。", dom.inventoryMessage));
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
      const checked = validateNewPassword({ next: dom.resetPassword.value, confirm: dom.resetConfirm.value });
      dom.resetPassword.value = "";
      dom.resetConfirm.value = "";
      if (!checked.ok) {
        setText(dom.resetMessage, checked.message);
        return;
      }
      if (!resetToken || !apiEndpoint) {
        setText(dom.resetMessage, "再設定リンクが無効です。もう一度申請してください。");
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
    showStatus("一覧を読み込んでいます。");
    try {
      listState = searchFilters(readFilters());
      await openList();
    } finally {
      dom.searchButton.disabled = false;
      showStatus("");
    }
  });
  dom.pagePrev.addEventListener("click", async () => {
    if (listState.page <= 1) {
      return;
    }
    listState = { ...listState, page: listState.page - 1 };
    await openList();
  });
  dom.pageNext.addEventListener("click", async () => {
    if (listState.page * PAGE_SIZE >= listTotal) {
      return;
    }
    listState = { ...listState, page: listState.page + 1 };
    await openList();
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
    mutation = null;
    setText(dom.alert, "");
    setText(dom.notice, "未確定の要求を破棄しました。サーバー側で処理済みの可能性は残ります。");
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
  dom.openQrButton.addEventListener("click", () => go(`/assets/${asset.assetId}/print`));
  dom.printButton.addEventListener("click", () => {
    if (options.print) {
      options.print();
      return;
    }
    window.print();
  });
  dom.backDetailButton.addEventListener("click", () => go(`/assets/${printAssetId}`));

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

  async function boot() {
    const locationLike = options.location || {
      hostname: "127.0.0.1",
      search: "",
      hash: options.hash || "",
    };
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
    const reset = readResetHash(options.hash || locationLike.hash || "");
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
    await openRoute(options.hash || "#/dashboard");
  }

  const progressTimer = setInterval(() => {
    if (!dom.app || dom.app.hidden || !dom.views.dashboard || dom.views.dashboard.hidden) {
      return;
    }
    openDashboard();
  }, 30000);
  if (typeof progressTimer.unref === "function") {
    progressTimer.unref();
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
      const item = lastListItems.find((row) => row.assetId === assetId) || knownAssets.get(assetId);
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
    const result = await callApi("asset.updateMany", payload);
    if (result.outcome !== "success" || !result.data) {
      setText(dom.listMessage, outcomeMessage(result));
      return;
    }
    const succeeded = result.data.succeeded || [];
    const failed = result.data.failed || [];
    const failedText = failed.map((item) => {
      const known = lastListItems.find((row) => row.assetId === item.assetId);
      const reason = outcomeMessage({ outcome: "business_error", error: { code: item.code } });
      return `${known ? known.assetNo : "対象"} ${reason}`;
    }).join("、");
    setText(dom.listMessage, `変更できた資産 ${succeeded.length}件。失敗 ${failed.length}件。${failedText}`);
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
    remove.addEventListener("click", () => guard(() => deleteMaster(entity, id), remove, "削除しています。", dom.masterMessage));
    row.className = "master-row";
    row.appendChild(text);
    row.appendChild(nameInput);
    row.appendChild(rename);
    row.appendChild(button);
    row.appendChild(remove);
    return row;
  }

  async function deleteMaster(entity, id) {
    const result = await callApi("master.delete", { entity, id });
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
    const result = await callApi("master.create", payload);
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
    const result = await callApi("master.update", payload);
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
