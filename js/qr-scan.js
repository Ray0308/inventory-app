import { validateQrPayload } from "./validate.js";

export const SCAN_MAX_EDGE = 640;
const SCAN_INTERVAL_MS = 120;

export function scanFrameSize(width, height, maxEdge = SCAN_MAX_EDGE) {
  const safeWidth = Math.max(0, Math.round(Number(width) || 0));
  const safeHeight = Math.max(0, Math.round(Number(height) || 0));
  if (safeWidth < 1 || safeHeight < 1) {
    return { width: 0, height: 0 };
  }
  const edge = Math.max(safeWidth, safeHeight);
  if (edge <= maxEdge) {
    return { width: safeWidth, height: safeHeight };
  }
  const scale = maxEdge / edge;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

export function scanImageData(jsQR, imageData) {
  if (typeof jsQR !== "function" || !imageData || !imageData.data) {
    return { ok: false, code: "UNAVAILABLE" };
  }
  const result = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "dontInvert" });
  if (!result || typeof result.data !== "string" || result.data === "") {
    return { ok: false, code: "NOT_FOUND" };
  }
  if (!validateQrPayload(result.data).ok) {
    return { ok: false, code: "INVALID" };
  }
  return { ok: true, value: result.data };
}

export function createCameraReader({ video, canvas, jsQR, mediaDevices, onPayload, onError }) {
  let stream = null;
  let frame = 0;
  let stopped = true;

  async function start() {
    stop();
    stopped = false;
    const devices = mediaDevices || (typeof navigator !== "undefined" ? navigator.mediaDevices : null);
    if (!devices || typeof devices.getUserMedia !== "function") {
      onError("このブラウザではカメラを起動できません。画像または資産番号を使ってください。");
      return;
    }
    try {
      stream = await devices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
    } catch {
      onError("カメラを利用できません。権限を許可するか、画像または資産番号を使ってください。");
      return;
    }
    if (stopped) {
      stop();
      return;
    }
    video.srcObject = stream;
    if (typeof video.play === "function") {
      await video.play();
    }
    let lastScanAt = 0;
    const tick = (timestamp) => {
      if (stopped) {
        return;
      }
      const now = typeof timestamp === "number" ? timestamp : Date.now();
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const size = scanFrameSize(width, height);
      if (size.width > 0 && size.height > 0 && canvas.getContext && now - lastScanAt >= SCAN_INTERVAL_MS) {
        lastScanAt = now;
        if (canvas.width !== size.width) {
          canvas.width = size.width;
        }
        if (canvas.height !== size.height) {
          canvas.height = size.height;
        }
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          context.drawImage(video, 0, 0, size.width, size.height);
          const found = scanImageData(jsQR, context.getImageData(0, 0, size.width, size.height));
          if (found.ok) {
            onPayload(found.value);
            return;
          }
        }
      }
      frame = scheduleFrame(tick);
    };
    frame = scheduleFrame(tick);
  }

  function stop() {
    stopped = true;
    if (frame) {
      cancelFrame(frame);
      frame = 0;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      stream = null;
    }
    if (video) {
      video.srcObject = null;
    }
  }

  return { start, stop };
}

function scheduleFrame(callback) {
  if (typeof requestAnimationFrame === "function") {
    return requestAnimationFrame(callback);
  }
  return setTimeout(callback, 16);
}

function cancelFrame(frame) {
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(frame);
    return;
  }
  clearTimeout(frame);
}
