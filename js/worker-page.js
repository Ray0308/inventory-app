import { createAuthClient, SESSION_KEY } from "./auth.js";
import { createApiRequest, createRequestId, postApiRequest } from "./api.js";
import { outcomeMessage } from "./admin-model.js";
import {
  clearPending,
  dropPending,
  listPending,
  putPending,
  recoverPending,
  sameUserPayload,
  scopeKey,
} from "./pending-ops.js";
import { resolveConfiguredEndpoint } from "./endpoint-config.js";
import { validateAssetNo } from "./validate.js";
import { createCameraReader, scanFrameSize, scanImageData } from "./qr-scan.js";

const CONDITIONS = [
  ["A", "A：問題なし"],
  ["B", "B：整備必要・整備可能"],
  ["C", "C：整備不可・交換推奨"],
  ["D", "D：故障・使用不可"],
  ["F", "F：廃棄予定"],
];
const TARGET_PAGE_SIZE = 20;

export function bindWorkerPage(dom, options = {}) {
  const clock = options.clock || (() => Date.now());
  const nextRequestId = options.createRequestId || createRequestId;
  let apiEndpoint = "";
  let run = null;
  let inPeriod = false;
  let asset = null;
  let listOrigin = "scan";
  let targetItems = [];
  let targetPage = 1;
  let targetTotal = 0;
  let condition = "";
  let pending = null;
  let camera = null;
  let photoBase64 = "";
  let homeToken = 0;
  let homeCache = null;
  let homeCachedAt = 0;
  let sessionTimer = null;
  let sessionEpoch = 0;
  let lookupGeneration = 0;
  let photoGeneration = 0;
  let photoStatus = "idle";
  let photoOwner = null;
  let confirmGeneration = 0;
  const checkResults = new Map();

  function setText(node, value) {
    if (node) {
      node.textContent = value == null ? "" : String(value);
    }
  }

  function setBusyText(node, text, busy) {
    setText(node, text);
    if (!node) {
      return;
    }
    const parts = String(node.className || "").split(/\s+/).filter((part) => part && part !== "is-loading");
    if (busy) {
      parts.push("is-loading");
    }
    node.className = parts.join(" ");
  }

  function show(name) {
    const leavingScan = dom.scan && dom.scan.hidden === false && name !== "scan";
    const leavingConfirm = dom.confirm && dom.confirm.hidden === false && name !== "confirm";
    dom.login.hidden = name !== "login";
    dom.home.hidden = name !== "home";
    dom.scan.hidden = name !== "scan";
    dom.confirm.hidden = name !== "confirm";
    if (dom.list) {
      dom.list.hidden = name !== "list";
    }
    if (name !== "scan") {
      stopCamera();
    }
    if (leavingScan) {
      lookupGeneration += 1;
    }
    if (leavingConfirm) {
      confirmGeneration += 1;
      cancelPhoto();
    }
  }

  function clearSessionTimer() {
    if (sessionTimer) {
      (options.clearTimeout || clearTimeout)(sessionTimer);
      sessionTimer = null;
    }
  }

  function workerScope() {
    const current = client().currentSession();
    return current && current.token ? scopeKey(current.token) : "";
  }

  function rememberCheck(assetId, requestId, payload, state) {
    const scope = workerScope();
    if (!scope) {
      return false;
    }
    if (state === "failed") {
      dropPending(options.storage, scope, requestId);
      checkResults.set(assetId, { requestId, payload, state });
      return true;
    }
    const stored = putPending(options.storage, {
      scope,
      requestId,
      action: "inventory.check",
      subjectId: assetId,
      payload,
      status: state === "inflight" ? "sending" : state === "failed" ? "failed" : "unknown",
      updatedAt: new Date(clock()).toISOString(),
    });
    if (stored || state === "unknown") checkResults.set(assetId, { requestId, payload, state });
    return stored;
  }

  function storedCheck(assetId) {
    const scope = workerScope();
    if (!scope) {
      return null;
    }
    const found = listPending(options.storage, scope, clock()).find((record) => record.action === "inventory.check" && record.subjectId === assetId
      && (record.status === "unknown" || (record.status === "error" && record.error && record.error.code === "REPAIR_REQUIRED")));
    return found ? { requestId: found.requestId, payload: found.payload, state: "unknown" } : null;
  }

  function clearAuthenticatedState() {
    clearPending(options.storage);
    if (dom.note) dom.note.value = "";
    stopCamera();
    sessionEpoch += 1;
    homeToken += 1;
    lookupGeneration += 1;
    confirmGeneration += 1;
    homeCache = null;
    run = null;
    inPeriod = false;
    asset = null;
    targetItems = [];
    targetPage = 1;
    targetTotal = 0;
    condition = "";
    pending = null;
    checkResults.clear();
    cancelPhoto();
  }

  function showLogin(message) {
    clearSessionTimer();
    show("login");
    setText(dom.loginMessage, message || "");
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
    if (dom.loading) {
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
    return () => {
      if (generation !== busyGeneration || !dom.loading) {
        return;
      }
      dom.loading.hidden = true;
      setText(dom.loading, "");
      if (typeof dom.loading.removeAttribute === "function") {
        dom.loading.removeAttribute("aria-busy");
      }
    };
  }

  function hold(button, work) {
    const generation = button ? (button.busyGeneration || 0) + 1 : 0;
    if (button) {
      button.busyGeneration = generation;
    }
    markBusy(button, true);
    const clear = () => {
      if (!button || button.busyGeneration === generation) {
        markBusy(button, false);
      }
    };
    let result;
    try {
      result = work();
    } catch (error) {
      clear();
      return Promise.reject(error);
    }
    return Promise.resolve(result).finally(clear);
  }

  function expireSession(message) {
    options.storage.removeItem(SESSION_KEY);
    clearAuthenticatedState();
    showLogin(message || "認証期限が切れています。再度ログインしてください。");
  }

  function scheduleSessionExpiry() {
    clearSessionTimer();
    const session = client().currentSession();
    if (!session || session.role !== "WORKER") {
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

  function client() {
    return createAuthClient({
      endpoint: apiEndpoint,
      storage: options.storage,
      fetchImpl: options.fetchImpl,
      now: clock,
      timeoutMs: 30000,
    });
  }

  async function callApi(action, payload, requestId) {
    const session = client().currentSession();
    if (!session || session.role !== "WORKER") {
      expireSession("認証期限が切れています。再度ログインしてください。");
      return { outcome: "business_error", error: { code: "UNAUTHENTICATED" } };
    }
    const request = createApiRequest({ action, payload, token: session.token, requestId });
    const result = await postApiRequest({
      endpoint: apiEndpoint,
      request,
      fetchImpl: options.fetchImpl,
      timeoutMs: 30000,
    });
    if (result.outcome === "business_error" && result.error && result.error.code === "UNAUTHENTICATED"
        && client().currentSession()?.token === session.token) {
      expireSession(outcomeMessage(result));
    }
    if (["RUN_NOT_OPEN", "OUTSIDE_PERIOD"].includes(result.error?.code)
        && payload.runId === homeCache?.run?.runId) {
      homeCache = null;
    }
    return result;
  }

  function stopCamera() {
    if (camera) {
      camera.stop();
      camera = null;
    }
    if (dom.video) {
      dom.video.hidden = true;
    }
  }

  function paintHome(data) {
    run = data.run;
    inPeriod = data.inPeriod === true;
    if (!run) {
      setText(dom.runMessage, "実施中の棚卸しはありません。");
      dom.scanButton.disabled = true;
      if (dom.listButton) {
        dom.listButton.disabled = true;
      }
      return;
    }
    dom.scanButton.disabled = !inPeriod;
    if (dom.listButton) {
      dom.listButton.disabled = !inPeriod;
    }
    setText(dom.runMessage, inPeriod
      ? `${run.name}（${run.startDate} から ${run.endDate}）`
      : `${run.name} は期間外です。確認は登録できません。`);
  }

  async function openHome() {
    const endBusy = beginBusy("棚卸し期間を確認しています。");
    try {
    const token = homeToken + 1;
    homeToken = token;
    show("home");
    if (homeCache?.run && homeCache.inPeriod && clock() - homeCachedAt < 60000) {
      paintHome(homeCache);
      scheduleSessionExpiry();
      return;
    } else {
      setText(dom.runMessage, "棚卸し期間を確認しています。");
      dom.scanButton.disabled = true;
      if (dom.listButton) dom.listButton.disabled = true;
    }
    const result = await callApi("inventory.activeRun", {});
    if (token !== homeToken) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.runMessage, outcomeMessage(result));
      dom.scanButton.disabled = true;
      if (dom.listButton) {
        dom.listButton.disabled = true;
      }
      return;
    }
    homeCache = result.data;
    homeCachedAt = clock();
    paintHome(result.data);
    scheduleSessionExpiry();
    } finally {
      endBusy();
    }
  }

  function cancelPhoto() {
    photoGeneration += 1;
    photoOwner = null;
    photoBase64 = "";
    photoStatus = "idle";
    if (dom.photoInput) {
      dom.photoInput.value = "";
    }
    if (dom.photoPreview) {
      dom.photoPreview.removeAttribute("src");
    }
    setText(dom.photoStatus, "");
    syncSaveButton();
  }

  function photoCurrent(owner) {
    return Boolean(owner
      && owner.epoch === sessionEpoch
      && owner.generation === photoGeneration
      && owner.assetId
      && asset
      && asset.assetId === owner.assetId
      && dom.confirm
      && dom.confirm.hidden === false);
  }

  function syncSaveButton() {
    if (!dom.saveButton) {
      return;
    }
    dom.saveButton.disabled = photoStatus === "loading" || photoStatus === "failed";
  }

  function lookupStillCurrent(generation, epoch) {
    const onScan = dom.scan && dom.scan.hidden === false;
    const onList = dom.list && dom.list.hidden === false;
    return generation === lookupGeneration && epoch === sessionEpoch && (onScan || onList);
  }

  function statusLine() {
    if (dom.list && dom.list.hidden === false) {
      return dom.listMessage;
    }
    return dom.scanMessage;
  }

  async function showTargetList(notice, page = targetPage || 1) {
    if (!dom.list || !run) {
      return;
    }
    const endBusy = beginBusy("対象を読み込んでいます。");
    try {
    show("list");
    setBusyText(dom.listMessage, "対象を読み込んでいます。", true);
    targetPage = Math.max(1, page);
    const result = await callApi("inventory.targets", {
      runId: run.runId,
      view: "unchecked",
      page: targetPage,
      pageSize: TARGET_PAGE_SIZE,
    });
    if (result.outcome !== "success" || !result.data) {
      setBusyText(dom.listMessage, outcomeMessage(result) || "対象一覧を取得できません。", false);
      return;
    }
    targetItems = result.data.items || [];
    targetPage = result.data.page || targetPage;
    targetTotal = result.data.total || targetItems.length;
    paintTargets();
    setBusyText(dom.listMessage, notice || "", false);
    } finally {
      endBusy();
    }
  }

  function paintTargets() {
    if (!dom.listItems) {
      return;
    }
    const active = targetItems.filter((item) => !item.excluded && !item.checked);
    const first = active.length === 0 ? 0 : (targetPage - 1) * TARGET_PAGE_SIZE + 1;
    const last = active.length ? Math.min(targetTotal, first + active.length - 1) : 0;
    setText(dom.listProgress, `未確認 ${targetTotal}　表示 ${first}-${last}`);
    if (dom.listPageLabel) {
      const pages = Math.max(1, Math.ceil(targetTotal / TARGET_PAGE_SIZE));
      setText(dom.listPageLabel, `${targetPage}/${pages}`);
    }
    if (dom.listPrevButton) {
      dom.listPrevButton.disabled = targetPage <= 1;
    }
    if (dom.listNextButton) {
      dom.listNextButton.disabled = targetPage * TARGET_PAGE_SIZE >= targetTotal;
    }
    fillFilter(dom.listCategory, active.map((item) => item.categoryName || ""));
    fillFilter(dom.listLocation, active.map((item) => item.locationName || ""));
    const query = (dom.listSearch && dom.listSearch.value || "").trim();
    const category = dom.listCategory ? dom.listCategory.value : "";
    const location = dom.listLocation ? dom.listLocation.value : "";
    const shown = active.filter((item) => {
      if (category && item.categoryName !== category) {
        return false;
      }
      if (location && item.locationName !== location) {
        return false;
      }
      if (!query) {
        return true;
      }
      return String(item.assetNo).includes(query) || String(item.name).includes(query);
    });
    dom.listItems.replaceChildren();
    if (shown.length === 0) {
      const empty = (options.createElement || document.createElement.bind(document))("p");
      empty.textContent = targetTotal === 0 ? "未確認の資産はありません。" : "このページに該当する資産はありません。";
      dom.listItems.appendChild(empty);
      return;
    }
    for (const item of shown) {
      const button = (options.createElement || document.createElement.bind(document))("button");
      button.type = "button";
      button.textContent = `${item.assetNo} ${item.name} ${item.categoryName || ""} ${item.locationName || ""}`.trim();
      button.addEventListener("click", () => hold(button, () => lookup({ assetNo: item.assetNo })));
      dom.listItems.appendChild(button);
    }
  }

  function fillFilter(select, values) {
    if (!select) {
      return;
    }
    const current = select.value;
    const unique = Array.from(new Set(values.filter(Boolean))).sort();
    select.replaceChildren();
    const all = (options.createElement || document.createElement.bind(document))("option");
    all.value = "";
    all.textContent = "すべて";
    select.appendChild(all);
    for (const value of unique) {
      const option = (options.createElement || document.createElement.bind(document))("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    }
    select.value = unique.includes(current) ? current : "";
  }

  async function lookup(payload, generation) {
    if (!run || !inPeriod) {
      setText(statusLine(), "実施中の棚卸し期間だけ確認できます。");
      return;
    }
    listOrigin = dom.list && dom.list.hidden === false ? "list" : "scan";
    const requestGeneration = generation || (lookupGeneration += 1);
    const epoch = sessionEpoch;
    const endBusy = beginBusy("備品を確認しています。");
    setText(statusLine(), "備品を確認しています。");
    if (dom.cameraButton) {
      dom.cameraButton.disabled = true;
      markBusy(dom.cameraButton, true);
    }
    let result;
    try {
      result = await callApi("inventory.lookup", { runId: run.runId, ...payload });
    } finally {
      if (lookupStillCurrent(requestGeneration, epoch) && dom.cameraButton) {
        dom.cameraButton.disabled = false;
        markBusy(dom.cameraButton, false);
      }
      endBusy();
    }
    if (!lookupStillCurrent(requestGeneration, epoch)) {
      return;
    }
    if (!result || result.outcome !== "success" || !result.data || !result.data.asset) {
      setText(statusLine(), `${outcomeMessage(result) || "資産を表示できません。"} QRか資産番号を確認して、もう一度読み取ってください。`);
      return;
    }
    const found = result.data.asset;
    if (found.purchaseUrl || found.source || found.photoAttachmentId) {
      setText(dom.scanMessage, "不要な管理情報が含まれているため、表示しません。");
      return;
    }
    asset = found;
    condition = "";
    pending = null;
    dom.resendButton.hidden = true;
    showAsset();
  }

  function showAsset() {
    confirmGeneration += 1;
    cancelPhoto();
    show("confirm");
    setText(dom.assetNo, asset.assetNo);
    setText(dom.assetName, asset.name);
    setText(dom.assetCategory, asset.categoryName);
    setText(dom.assetItemType, asset.itemTypeName);
    setText(dom.assetLocation, asset.locationName);
    setText(dom.assetCondition, asset.condition);
    const warning = asset.checked
      ? `この棚卸しでは確認済みです。${asset.lastCheckedAt || ""} ${asset.lastCheckedBy || ""} 登録済み状態 ${asset.lastCondition || ""}。必要なら再登録できます。`
      : "";
    setText(dom.confirmMessage, warning);
    dom.note.value = "";
    const prior = checkResults.get(asset.assetId) || storedCheck(asset.assetId);
    if (prior && prior.state === "unknown") {
      checkResults.set(asset.assetId, prior);
    }
    if (prior && prior.state === "unknown") {
      dom.note.value = prior.payload.note || "";
      if (dom.workerName && prior.payload.workerName) {
        dom.workerName.value = prior.payload.workerName;
      }
      condition = prior.payload.condition || condition;
      if (prior.payload.photoBase64) {
        photoBase64 = prior.payload.photoBase64;
        photoStatus = "ready";
        photoOwner = { epoch: sessionEpoch, generation: photoGeneration, assetId: asset.assetId };
        if (dom.photoPreview) {
          dom.photoPreview.src = `data:image/jpeg;base64,${photoBase64}`;
        }
      }
      pending = { requestId: prior.requestId, payload: prior.payload };
      dom.resendButton.hidden = false;
      setText(dom.confirmMessage, "結果が不明です。同じ内容で再送を押してください。");
    }
    dom.choices.replaceChildren();
    for (const [value, label] of CONDITIONS) {
      const button = (options.createElement || document.createElement.bind(document))("button");
      button.type = "button";
      button.textContent = label;
      if (value === condition) {
        button.setAttribute("aria-pressed", "true");
      }
      button.addEventListener("click", () => {
        condition = value;
        for (const child of dom.choices.children) {
          if (child === button) {
            child.setAttribute("aria-pressed", "true");
          } else {
            child.removeAttribute("aria-pressed");
          }
        }
        setText(dom.confirmMessage, warning ? `${warning} 選択中 ${label}` : label);
      });
      dom.choices.appendChild(button);
    }
    if (dom.confirmBackButton) {
      dom.confirmBackButton.textContent = listOrigin === "list" ? "一覧へ戻る" : "読み取りへ戻る";
    }
  }

  function notifySaved(name, savedCondition) {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(80);
    }
    const audioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (audioContext) {
      try {
        const context = new audioContext();
        const oscillator = context.createOscillator();
        oscillator.frequency.value = 880;
        oscillator.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.12);
      } catch {
        // 音を出せない端末でも登録結果は画面に出す。
      }
    }
    setText(dom.scanMessage, `${name} を状態 ${savedCondition} で登録しました。`);
    const timer = setTimeout(() => {
      if (dom.scanMessage && dom.scanMessage.textContent.includes("登録しました")) {
        setText(dom.scanMessage, "次のQRを読み取れます。");
      }
    }, 3000);
    if (typeof timer.unref === "function") {
      timer.unref();
    }
  }

  function sameAssetVisible(targetId, epoch, view) {
    return epoch === sessionEpoch
      && view === confirmGeneration
      && asset
      && asset.assetId === targetId
      && dom.confirm
      && dom.confirm.hidden === false;
  }

  async function save(forceSame) {
    if (!asset || !run) {
      return;
    }
    if (photoStatus === "loading") {
      setText(dom.confirmMessage, "写真を読み込んでいます。読み込みが終わるまで登録できません。");
      return;
    }
    if (photoStatus === "failed") {
      setText(dom.confirmMessage, "写真を読み込めませんでした。選び直すか、写真を外してから登録してください。");
      return;
    }
    if (!condition) {
      setText(dom.confirmMessage, "状態を選択してください。");
      return;
    }
    const targetId = asset.assetId;
    const existing = checkResults.get(targetId);
    if (existing && existing.state === "inflight") {
      setText(dom.confirmMessage, "この備品の登録結果を確認しています。");
      return;
    }
    if (dom.saveButton && dom.saveButton.disabled) {
      return;
    }
    const payload = {
      runId: run.runId,
      assetId: targetId,
      expectedVersion: asset.version,
      condition,
      note: dom.note.value,
      workerName: dom.workerName ? dom.workerName.value : "",
    };
    if (photoBase64) {
      if (!photoCurrent(photoOwner)) {
        setText(dom.confirmMessage, "写真は別の操作のものです。選び直してください。");
        return;
      }
      payload.photoBase64 = photoBase64;
    }
    let requestId = nextRequestId();
    if (existing && existing.state === "unknown") {
      if (!forceSame || !sameUserPayload(existing.payload, payload)) {
        setText(dom.confirmMessage, "結果が不明です。備考と状態と写真を元に戻し、同じ内容で再送を押してください。版の番号が変わっていても、元の要求を照合します。");
        dom.resendButton.hidden = false;
        return;
      }
      requestId = existing.requestId;
      payload.expectedVersion = existing.payload.expectedVersion;
      payload.note = existing.payload.note;
      payload.condition = existing.payload.condition;
      payload.workerName = existing.payload.workerName;
      if (existing.payload.photoBase64) {
        payload.photoBase64 = existing.payload.photoBase64;
      } else {
        delete payload.photoBase64;
      }
    } else if (forceSame && pending && sameUserPayload(pending.payload, payload)) {
      requestId = pending.requestId;
      payload.expectedVersion = pending.payload.expectedVersion;
    }
    const epoch = sessionEpoch;
    const view = confirmGeneration;
    const keptMessage = dom.confirmMessage ? dom.confirmMessage.textContent : "";
    const busyButton = forceSame && dom.resendButton ? dom.resendButton : dom.saveButton;
    if (dom.saveButton) {
      dom.saveButton.disabled = true;
    }
    markBusy(busyButton, true);
    const endBusy = beginBusy("登録しています。");
    let rollback = null;
    let refillPage = 0;
    setText(dom.confirmMessage, "登録しています。");
    try {
      if (!rememberCheck(targetId, requestId, payload, "inflight")) {
        setText(dom.confirmMessage, "端末の保存領域を使えないため未送信です。入力は残っています。管理者に連絡するか、写真を外してやり直してください。");
        return;
      }
      pending = { requestId, payload };
      if (listOrigin === "list" && targetItems.some(item => item.assetId === targetId)) {
        const previous = targetItems;
        const previousTotal = targetTotal;
        if (previousTotal > targetPage * TARGET_PAGE_SIZE) refillPage = targetPage;
        else if (previous.length === 1 && targetPage > 1) refillPage = targetPage - 1;
        const remaining = previous.filter(item => item.assetId !== targetId);
        targetItems = remaining;
        targetTotal = Math.max(0, targetTotal - 1);
        rollback = () => {
          if (targetItems !== remaining || epoch !== sessionEpoch) return;
          targetItems = previous;
          targetTotal = previousTotal;
          paintTargets();
        };
        paintTargets();
      }
      const result = await callApi("inventory.check", payload, requestId);
      if (epoch !== sessionEpoch) {
        return;
      }
      const current = checkResults.get(targetId);
      if (!current || current.requestId !== requestId) {
        return;
      }
      const stillHere = sameAssetVisible(targetId, epoch, view);
      if (result.outcome === "unknown" || (result.error && result.error.code === "REPAIR_REQUIRED" && !result.error.blockedByOther)) {
        rememberCheck(targetId, requestId, payload, "unknown");
        if (stillHere) {
          dom.resendButton.hidden = false;
          setText(dom.confirmMessage, `${outcomeMessage(result)} 入力は残っています。同じ内容のまま再送を押してください。`);
        }
        return;
      }
      if (result.outcome !== "success") {
        rememberCheck(targetId, requestId, payload, "failed");
        pending = null;
        if (stillHere) {
          dom.resendButton.hidden = true;
          setText(dom.confirmMessage, `${outcomeMessage(result)} 入力は残っています。もう一度登録を押してください。`);
        }
        return;
      }
      rollback = null;
      checkResults.delete(targetId);
      dropPending(options.storage, workerScope(), requestId);
      pending = null;
      if (!stillHere) {
        return;
      }
      dom.resendButton.hidden = true;
      const savedName = asset.name;
      const savedCondition = condition;
      asset = null;
      condition = "";
      if (listOrigin === "list") {
        const notice = `${savedName} を状態 ${savedCondition} で登録しました。`;
        if (refillPage) {
          await showTargetList(notice, refillPage);
          return;
        }
        show("list");
        setBusyText(dom.listMessage, notice, false);
      } else {
        show("scan");
        notifySaved(savedName, savedCondition);
      }
    } catch {
      if (sameAssetVisible(targetId, epoch, view)) {
        setText(dom.confirmMessage, keptMessage || "処理を完了できませんでした。通信を確認して、もう一度登録を押してください。");
      }
    } finally {
      if (rollback) rollback();
      markBusy(busyButton, false);
      endBusy();
      if (sameAssetVisible(targetId, epoch, view) && dom.saveButton) {
        dom.saveButton.disabled = photoStatus === "loading" || photoStatus === "failed";
      }
    }
  }

  async function readPhoto(file) {
    if (options.readPhoto) {
      return options.readPhoto(file);
    }
    if (typeof createImageBitmap !== "function" || !dom.canvas || !dom.canvas.getContext) {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (const byte of bytes) {
        binary += String.fromCharCode(byte);
      }
      return btoa(binary);
    }
    const bitmap = await createImageBitmap(file);
    const canvas = dom.canvas;
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.7);
    return url.split(",").pop();
  }

  async function readFile(file) {
    if (!file || !options.decodeFile) {
      const bitmap = await createImageBitmap(file);
      const canvas = dom.canvas;
      const size = scanFrameSize(bitmap.width, bitmap.height);
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, size.width, size.height);
      return scanImageData(options.jsQR || globalThis.jsQR, context.getImageData(0, 0, size.width, size.height));
    }
    return options.decodeFile(file);
  }

  dom.loginButton.addEventListener("click", async () => {
    if (!apiEndpoint) {
      setText(dom.loginMessage, "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
      return;
    }
    const pin = dom.pin.value;
    const workerName = dom.workerName ? dom.workerName.value.trim() : "";
    if (!workerName) {
      setText(dom.loginMessage, "作業者名を入力してください。");
      return;
    }
    if (dom.loginButton.disabled) {
      return;
    }
    dom.pin.value = "";
    dom.loginButton.disabled = true;
    markBusy(dom.loginButton, true);
    const endBusy = beginBusy("ログインしています。");
    setText(dom.loginMessage, "ログインしています。");
    try {
      const result = await client().loginWorker(pin, workerName);
      if (result.outcome !== "success" || !result.data || result.data.role !== "WORKER") {
        setText(dom.loginMessage, `${outcomeMessage(result) || "ログインできません。"} 名前と4桁の数字を確認して、もう一度ログインを押してください。`);
        return;
      }
    scheduleSessionExpiry();
    recoverPending(options.storage, workerScope(), clock());
    await openHome();
    } catch {
      setText(dom.loginMessage, "処理を完了できませんでした。通信を確認して、もう一度ログインを押してください。");
    } finally {
      dom.loginButton.disabled = false;
      markBusy(dom.loginButton, false);
      endBusy();
    }
  });
  dom.logoutButton.addEventListener("click", async () => {
    const unresolved = [...checkResults.values()].some((item) => item.state === "unknown" || item.state === "inflight")
      || listPending(options.storage, workerScope(), clock()).some((record) => record.status === "unknown" || record.status === "sending");
    if (unresolved) {
      const accepted = typeof options.confirm === "function"
        ? options.confirm("結果が不明な登録が残っています。ログアウトすると、この画面から同じ要求を再送できなくなります。ログアウトしますか？") === true
        : typeof confirm === "function" && confirm("結果が不明な登録が残っています。ログアウトすると、この画面から同じ要求を再送できなくなります。ログアウトしますか？");
      if (!accepted) {
        setText(dom.confirmMessage, "ログアウトを取り消しました。不明な要求は残しています。");
        return;
      }
    }
    clearAuthenticatedState();
    await client().logout();
    showLogin("ログアウトしました。");
  });
  dom.scanButton.addEventListener("click", () => {
    listOrigin = "scan";
    show("scan");
    setText(dom.scanMessage, "");
  });
  if (dom.listButton) {
    dom.listButton.addEventListener("click", () => hold(dom.listButton, () => {
      targetPage = 1;
      return showTargetList("", 1);
    }));
  }
  if (dom.listBackButton) {
    dom.listBackButton.addEventListener("click", () => hold(dom.listBackButton, () => openHome()));
  }
  if (dom.listUnchecked) {
    dom.listUnchecked.hidden = true;
  }
  if (dom.listPrevButton) {
    dom.listPrevButton.addEventListener("click", () => hold(dom.listPrevButton, () => {
      if (targetPage > 1) return showTargetList("", targetPage - 1);
      return undefined;
    }));
  }
  if (dom.listNextButton) {
    dom.listNextButton.addEventListener("click", () => hold(dom.listNextButton, () => {
      if (targetPage * TARGET_PAGE_SIZE < targetTotal) return showTargetList("", targetPage + 1);
      return undefined;
    }));
  }
  for (const filter of [dom.listSearch, dom.listCategory, dom.listLocation]) {
    if (filter) {
      filter.addEventListener("input", () => paintTargets());
      filter.addEventListener("change", () => paintTargets());
    }
  }
  dom.scanBackButton.addEventListener("click", () => hold(dom.scanBackButton, () => openHome()));
  dom.cameraButton.addEventListener("click", async () => {
    stopCamera();
    if (dom.video) {
      dom.video.hidden = false;
    }
    camera = createCameraReader({
      video: dom.video,
      canvas: dom.canvas,
      jsQR: options.jsQR || globalThis.jsQR,
      mediaDevices: options.mediaDevices,
      onPayload(value) {
        stopCamera();
        lookup({ qr: value });
      },
      onError(message) {
        setText(dom.scanMessage, message);
      },
    });
    await camera.start();
  });
  dom.imageInput.addEventListener("change", async () => {
    const file = dom.imageInput.files && dom.imageInput.files[0];
    dom.imageInput.value = "";
    if (!file) {
      return;
    }
    const generation = lookupGeneration += 1;
    const epoch = sessionEpoch;
    let found;
    try {
      found = await readFile(file);
    } catch {
      found = { ok: false };
    }
    if (!lookupStillCurrent(generation, epoch)) {
      return;
    }
    if (!found || !found.ok) {
      setText(dom.scanMessage, found && found.code === "INVALID" ? "QRの形式が違います。" : "QRを読み取れません。");
      return;
    }
    await lookup({ qr: found.value }, generation);
  });
  dom.assetNoButton.addEventListener("click", () => hold(dom.assetNoButton, async () => {
    const assetNo = dom.assetNoInput.value.trim();
    if (!validateAssetNo(assetNo).ok) {
      setText(dom.scanMessage, "資産番号の形式を確認してください。");
      return;
    }
    await lookup({ assetNo });
  }));
  if (dom.photoInput) {
    dom.photoInput.addEventListener("change", async () => {
      const file = dom.photoInput.files && dom.photoInput.files[0];
      if (!file || !asset) {
        return;
      }
      photoGeneration += 1;
      const owner = { epoch: sessionEpoch, generation: photoGeneration, assetId: asset.assetId };
      photoOwner = owner;
      photoBase64 = "";
      photoStatus = "loading";
      if (dom.photoPreview) {
        dom.photoPreview.removeAttribute("src");
      }
      setText(dom.photoStatus, "写真を読み込んでいます。");
      syncSaveButton();
      try {
        const encoded = await readPhoto(file);
        if (!photoCurrent(owner)) {
          return;
        }
        photoBase64 = encoded;
        photoStatus = "ready";
        if (dom.photoPreview) {
          dom.photoPreview.src = `data:image/jpeg;base64,${photoBase64}`;
        }
        setText(dom.photoStatus, "写真を読み込みました。");
      } catch {
        if (!photoCurrent(owner)) {
          return;
        }
        photoBase64 = "";
        photoStatus = "failed";
        if (dom.photoPreview) {
          dom.photoPreview.removeAttribute("src");
        }
        setText(dom.photoStatus, "写真を読み込めませんでした。選び直すか、写真を外してください。");
      } finally {
        if (photoCurrent(owner)) {
          syncSaveButton();
        }
      }
    });
  }
  if (dom.photoClearButton) {
    dom.photoClearButton.addEventListener("click", () => {
      cancelPhoto();
      setText(dom.confirmMessage, "写真を外しました。");
    });
  }
  dom.saveButton.addEventListener("click", () => save(false));
  dom.resendButton.addEventListener("click", () => save(true));
  dom.confirmBackButton.addEventListener("click", () => {
    if (listOrigin === "list") {
      return showTargetList();
    }
    show("scan");
  });
  if (options.documentTarget) {
    options.documentTarget.addEventListener("visibilitychange", () => {
      if (options.documentTarget.visibilityState === "hidden") {
        stopCamera();
        return;
      }
      if (options.documentTarget.visibilityState === "visible" && dom.login.hidden) {
        const session = client().currentSession();
        if (!session || session.role !== "WORKER") {
          expireSession("認証期限が切れています。再度ログインしてください。");
          return;
        }
        scheduleSessionExpiry();
      }
    });
  }

  async function boot() {
    const locationLike = options.location || { hostname: "127.0.0.1", search: "", hash: "" };
    let resolved = { ok: false, code: "UNSET" };
    if (options.endpoint || options.loadConfig) {
      const config = options.loadConfig
        ? await options.loadConfig()
        : { development: { apiUrl: options.endpoint }, production: { apiUrl: options.endpoint } };
      resolved = resolveConfiguredEndpoint(config, locationLike);
    } else {
      try {
        const response = await fetch("config/endpoints.json", { cache: "no-store" });
        resolved = response.ok ? resolveConfiguredEndpoint(await response.json(), locationLike) : resolved;
      } catch {
        resolved = { ok: false, code: "UNSET" };
      }
    }
    apiEndpoint = resolved.ok ? resolved.value : "";
    if (!apiEndpoint) {
      show("login");
      dom.loginButton.disabled = true;
      setText(dom.loginMessage, resolved.code === "QUERY_OVERRIDE"
        ? "URLの指定で接続先を変えることはできません。"
        : "APIの接続先が未設定です。環境設定へ登録してください。この画面からURLは入力できません。");
      return;
    }
    const session = client().currentSession();
    if (!session || session.role !== "WORKER") {
      clearPending(options.storage);
      if (session) {
        options.storage.removeItem(SESSION_KEY);
      }
      showLogin(session ? "作業者としてログインしてください。" : "");
      return;
    }
    recoverPending(options.storage, workerScope(), clock());
    await openHome();
  }

  const ready = boot();
  return { ready, stopCamera };
}

function byId(id) {
  return document.getElementById(id);
}

if (typeof document !== "undefined" && document.getElementById("worker-pin")) {
  bindWorkerPage({
    login: byId("login-view"),
    home: byId("home-view"),
    scan: byId("scan-view"),
    confirm: byId("confirm-view"),
    pin: byId("worker-pin"),
    workerName: byId("worker-name"),
    loading: byId("loading"),
    loginButton: byId("login-button"),
    loginMessage: byId("login-message"),
    setupMessage: byId("setup-message"),
    runMessage: byId("run-message"),
    listButton: byId("list-button"),
    list: byId("list-view"),
    listProgress: byId("list-progress"),
    listSearch: byId("list-search"),
    listCategory: byId("list-category"),
    listLocation: byId("list-location"),
    listUnchecked: byId("list-unchecked"),
    listItems: byId("list-items"),
    listMessage: byId("list-message"),
    listBackButton: byId("list-back-button"),
    listPrevButton: byId("list-prev-button"),
    listNextButton: byId("list-next-button"),
    listPageLabel: byId("list-page-label"),
    scanButton: byId("scan-button"),
    logoutButton: byId("logout-button"),
    video: byId("camera-video"),
    canvas: byId("camera-canvas"),
    scanMessage: byId("scan-message"),
    cameraButton: byId("camera-button"),
    imageInput: byId("image-input"),
    assetNoInput: byId("asset-no-input"),
    assetNoButton: byId("asset-no-button"),
    scanBackButton: byId("scan-back-button"),
    assetNo: byId("asset-no"),
    assetName: byId("asset-name"),
    assetCategory: byId("asset-category"),
    assetItemType: byId("asset-item-type"),
    assetLocation: byId("asset-location"),
    assetCondition: byId("asset-condition"),
    choices: byId("condition-choices"),
    note: byId("check-note"),
    photoInput: byId("photo-input"),
    photoStatus: byId("photo-status"),
    photoPreview: byId("photo-preview"),
    photoClearButton: byId("photo-clear-button"),
    saveButton: byId("save-button"),
    resendButton: byId("resend-button"),
    confirmBackButton: byId("confirm-back-button"),
    confirmMessage: byId("confirm-message"),
  }, {
    storage: sessionStorage,
    fetchImpl: globalThis.fetch.bind(globalThis),
    jsQR: globalThis.jsQR,
    documentTarget: document,
  });
}
