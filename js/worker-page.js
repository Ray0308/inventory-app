import { createAuthClient, SESSION_KEY } from "./auth.js";
import { createApiRequest, createRequestId, postApiRequest } from "./api.js";
import { outcomeMessage } from "./admin-model.js";
import { resolveConfiguredEndpoint } from "./endpoint-config.js";
import { validateAssetNo } from "./validate.js";
import { createCameraReader, scanImageData } from "./qr-scan.js";

const CONDITIONS = [
  ["A", "A：問題なし"],
  ["B", "B：整備必要・整備可能"],
  ["C", "C：整備不可・交換推奨"],
  ["D", "D：故障・使用不可"],
  ["F", "F：廃棄予定"],
];

export function bindWorkerPage(dom, options = {}) {
  const clock = options.clock || (() => Date.now());
  const nextRequestId = options.createRequestId || createRequestId;
  let apiEndpoint = "";
  let run = null;
  let inPeriod = false;
  let asset = null;
  let condition = "";
  let pending = null;
  let camera = null;
  let photoBase64 = "";
  let homeToken = 0;
  let homeCache = null;
  let sessionTimer = null;

  function setText(node, value) {
    if (node) {
      node.textContent = value == null ? "" : String(value);
    }
  }

  function show(name) {
    dom.login.hidden = name !== "login";
    dom.home.hidden = name !== "home";
    dom.scan.hidden = name !== "scan";
    dom.confirm.hidden = name !== "confirm";
    if (name !== "scan") {
      stopCamera();
    }
  }

  function clearSessionTimer() {
    if (sessionTimer) {
      (options.clearTimeout || clearTimeout)(sessionTimer);
      sessionTimer = null;
    }
  }

  function clearAuthenticatedState() {
    stopCamera();
    homeToken += 1;
    homeCache = null;
    run = null;
    inPeriod = false;
    asset = null;
    condition = "";
    pending = null;
    photoBase64 = "";
  }

  function showLogin(message) {
    clearSessionTimer();
    show("login");
    setText(dom.loginMessage, message || "");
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
    if (result.outcome === "business_error" && result.error && result.error.code === "UNAUTHENTICATED") {
      expireSession(outcomeMessage(result));
    }
    return result;
  }

  function stopCamera() {
    if (camera) {
      camera.stop();
      camera = null;
    }
  }

  function paintHome(data) {
    run = data.run;
    inPeriod = data.inPeriod === true;
    if (!run) {
      setText(dom.runMessage, "実施中の棚卸しはありません。");
      dom.scanButton.disabled = true;
      return;
    }
    dom.scanButton.disabled = !inPeriod;
    setText(dom.runMessage, inPeriod
      ? `${run.name}（${run.startDate} から ${run.endDate}）`
      : `${run.name} は期間外です。確認は登録できません。`);
  }

  async function openHome() {
    const token = homeToken + 1;
    homeToken = token;
    show("home");
    if (homeCache) {
      paintHome(homeCache);
    } else {
      setText(dom.runMessage, "棚卸し期間を確認しています。");
      dom.scanButton.disabled = true;
    }
    const result = await callApi("inventory.activeRun", {});
    if (token !== homeToken) {
      return;
    }
    if (result.outcome !== "success" || !result.data) {
      setText(dom.runMessage, outcomeMessage(result));
      dom.scanButton.disabled = true;
      return;
    }
    homeCache = result.data;
    paintHome(result.data);
    scheduleSessionExpiry();
  }

  async function lookup(payload) {
    if (!run || !inPeriod) {
      setText(dom.scanMessage, "実施中の棚卸し期間だけ確認できます。");
      return;
    }
    setText(dom.scanMessage, "備品を確認しています。");
    if (dom.cameraButton) {
      dom.cameraButton.disabled = true;
    }
    let result;
    try {
      result = await callApi("inventory.lookup", { runId: run.runId, ...payload });
    } finally {
      if (dom.cameraButton) {
        dom.cameraButton.disabled = false;
      }
    }
    if (result.outcome !== "success" || !result.data || !result.data.asset) {
      setText(dom.scanMessage, `${outcomeMessage(result) || "資産を表示できません。"} QRか資産番号を確認して、もう一度読み取ってください。`);
      return;
    }
    const found = result.data.asset;
    if (found.purchaseUrl || found.source || found.photoAttachmentId) {
      setText(dom.scanMessage, "不要な管理情報が含まれているため、表示しません。");
      return;
    }
    asset = found;
    condition = "A";
    photoBase64 = "";
    pending = null;
    dom.resendButton.hidden = true;
    showAsset();
  }

  function showAsset() {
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

  async function save(forceSame) {
    if (!asset || !run) {
      return;
    }
    if (!condition) {
      setText(dom.confirmMessage, "状態を選択してください。");
      return;
    }
    if (dom.saveButton && dom.saveButton.disabled) {
      return;
    }
    if (dom.saveButton) {
      dom.saveButton.disabled = true;
    }
    const keptMessage = dom.confirmMessage ? dom.confirmMessage.textContent : "";
    setText(dom.confirmMessage, "登録しています。");
    try {
      const payload = {
        runId: run.runId,
        assetId: asset.assetId,
        expectedVersion: asset.version,
        condition,
        note: dom.note.value,
        workerName: dom.workerName ? dom.workerName.value : "",
      };
      if (photoBase64) {
        payload.photoBase64 = photoBase64;
      }
      let requestId = nextRequestId();
      if (forceSame && pending && JSON.stringify(pending.payload) === JSON.stringify(payload)) {
        requestId = pending.requestId;
      }
      pending = { requestId, payload };
      const result = await callApi("inventory.check", payload, requestId);
      if (result.outcome === "unknown" || (result.error && result.error.code === "REPAIR_REQUIRED")) {
        dom.resendButton.hidden = false;
        setText(dom.confirmMessage, `${outcomeMessage(result)} 入力は残っています。同じ内容のまま再送を押してください。`);
        return;
      }
      if (result.outcome !== "success") {
        pending = null;
        dom.resendButton.hidden = true;
        setText(dom.confirmMessage, `${outcomeMessage(result)} 入力は残っています。もう一度登録を押してください。`);
        return;
      }
      pending = null;
      dom.resendButton.hidden = true;
      const savedName = asset.name;
      const savedCondition = condition;
      asset = null;
      condition = "A";
      show("scan");
      notifySaved(savedName, savedCondition);
    } catch {
      setText(dom.confirmMessage, keptMessage || "処理を完了できませんでした。通信を確認して、もう一度登録を押してください。");
    } finally {
      if (dom.saveButton) {
        dom.saveButton.disabled = false;
      }
    }
  }

  async function readPhoto(file) {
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
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      return scanImageData(options.jsQR || globalThis.jsQR, context.getImageData(0, 0, bitmap.width, bitmap.height));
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
    setText(dom.loginMessage, "ログインしています。");
    try {
      const result = await client().loginWorker(pin, workerName);
      if (result.outcome !== "success" || !result.data || result.data.role !== "WORKER") {
        setText(dom.loginMessage, `${outcomeMessage(result) || "ログインできません。"} 名前と4桁の数字を確認して、もう一度ログインを押してください。`);
        return;
      }
      scheduleSessionExpiry();
      await openHome();
    } catch {
      setText(dom.loginMessage, "処理を完了できませんでした。通信を確認して、もう一度ログインを押してください。");
    } finally {
      dom.loginButton.disabled = false;
    }
  });
  dom.logoutButton.addEventListener("click", async () => {
    clearAuthenticatedState();
    await client().logout();
    showLogin("ログアウトしました。");
  });
  dom.scanButton.addEventListener("click", () => {
    show("scan");
    setText(dom.scanMessage, "");
  });
  dom.scanBackButton.addEventListener("click", () => openHome());
  dom.cameraButton.addEventListener("click", async () => {
    stopCamera();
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
    const found = await readFile(file);
    if (!found.ok) {
      setText(dom.scanMessage, found.code === "INVALID" ? "QRの形式が違います。" : "QRを読み取れません。");
      return;
    }
    await lookup({ qr: found.value });
  });
  dom.assetNoButton.addEventListener("click", async () => {
    const assetNo = dom.assetNoInput.value.trim();
    if (!validateAssetNo(assetNo).ok) {
      setText(dom.scanMessage, "資産番号の形式を確認してください。");
      return;
    }
    await lookup({ assetNo });
  });
  if (dom.photoInput) {
    dom.photoInput.addEventListener("change", async () => {
      const file = dom.photoInput.files && dom.photoInput.files[0];
      if (!file) {
        return;
      }
      photoBase64 = await readPhoto(file);
      if (dom.photoPreview) {
        dom.photoPreview.src = `data:image/jpeg;base64,${photoBase64}`;
      }
    });
  }
  if (dom.photoClearButton) {
    dom.photoClearButton.addEventListener("click", () => {
      photoBase64 = "";
      if (dom.photoPreview) {
        dom.photoPreview.removeAttribute("src");
      }
    });
  }
  dom.saveButton.addEventListener("click", () => save(false));
  dom.resendButton.addEventListener("click", () => save(true));
  dom.confirmBackButton.addEventListener("click", () => {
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
      if (session) {
        options.storage.removeItem(SESSION_KEY);
      }
      showLogin(session ? "作業者としてログインしてください。" : "");
      return;
    }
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
    loginButton: byId("login-button"),
    loginMessage: byId("login-message"),
    setupMessage: byId("setup-message"),
    runMessage: byId("run-message"),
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
