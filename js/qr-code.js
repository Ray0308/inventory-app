import { validateQrPayload } from "./validate.js";

export function qrPayloads(assetIds) {
  const payloads = [];
  for (const assetId of assetIds || []) {
    const payload = `INV1:${assetId}`;
    if (validateQrPayload(payload).ok) {
      payloads.push(payload);
    }
  }
  return payloads;
}

export function acceptQrPayload(assetId, qr) {
  const expected = `INV1:${assetId}`;
  if (qr !== expected || !validateQrPayload(qr).ok) {
    return { ok: false };
  }
  return { ok: true, value: expected };
}

export function encodeQr(qrcode, payload) {
  if (typeof qrcode !== "function" || !validateQrPayload(payload).ok) {
    throw new Error("QR payload must be INV1:UUID");
  }
  if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs["UTF-8"]) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
  }
  const qr = qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  return {
    count: qr.getModuleCount(),
    isDark(row, column) {
      return qr.isDark(row, column);
    },
  };
}

export function rasterizeQr(matrix, scale = 8, quiet = 4) {
  const count = matrix.count;
  const size = (count + quiet * 2) * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  data.fill(255);
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (!matrix.isDark(row, column)) {
        continue;
      }
      for (let y = 0; y < scale; y += 1) {
        for (let x = 0; x < scale; x += 1) {
          const pixelX = (column + quiet) * scale + x;
          const pixelY = (row + quiet) * scale + y;
          const offset = (pixelY * size + pixelX) * 4;
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
          data[offset + 3] = 255;
        }
      }
    }
  }
  return { data, width: size, height: size };
}

export function drawQrCanvas(canvas, matrix, scale = 8, quiet = 4) {
  const image = rasterizeQr(matrix, scale, quiet);
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("canvas is unavailable");
  }
  const frame = context.createImageData(image.width, image.height);
  frame.data.set(image.data);
  context.putImageData(frame, 0, 0);
  return image;
}
