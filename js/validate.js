const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ASSET_NO_PATTERN = /^(\d{2})-(\d{2})-(\d{4})-(\d{4})$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH_PATTERN = /^(\d{4})-(\d{2})$/;
const PIN_PATTERN = /^\d{4}$/;
const QR_PREFIX = "INV1:";
const CONDITIONS = new Set(["A", "B", "C", "D", "F"]);
const ACQUISITION_TYPES = new Set(["PURCHASE", "GIFT", "UNKNOWN"]);

function reject(code) {
  return { ok: false, code };
}

function accept(value) {
  return { ok: true, value };
}

function isLeapYear(year) {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

function daysInMonth(year, month) {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1];
}

export function validateUuid(value) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    return reject("INVALID_UUID");
  }
  return accept(value);
}

export function validateQrPayload(value) {
  if (typeof value !== "string" || !value.startsWith(QR_PREFIX)) {
    return reject("INVALID_QR");
  }
  const id = value.slice(QR_PREFIX.length);
  if (!validateUuid(id).ok) {
    return reject("INVALID_QR");
  }
  return accept(value);
}

export function validateAssetNo(value) {
  if (typeof value !== "string") {
    return reject("INVALID_ASSET_NO");
  }
  const match = ASSET_NO_PATTERN.exec(value);
  if (!match) {
    return reject("INVALID_ASSET_NO");
  }
  const yearMonth = match[3];
  const serial = match[4];
  if (yearMonth !== "0000") {
    const month = Number(yearMonth.slice(2));
    if (month < 1 || month > 12) {
      return reject("INVALID_ASSET_NO");
    }
  }
  const serialNumber = Number(serial);
  if (serialNumber < 1 || serialNumber > 9999) {
    return reject("INVALID_ASSET_NO");
  }
  return accept(value);
}

export function validateCondition(value) {
  if (typeof value !== "string" || !CONDITIONS.has(value)) {
    return reject("INVALID_CONDITION");
  }
  return accept(value);
}

export function validateDate(value) {
  if (typeof value !== "string") {
    return reject("INVALID_DATE");
  }
  const match = DATE_PATTERN.exec(value);
  if (!match) {
    return reject("INVALID_DATE");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return reject("INVALID_DATE");
  }
  return accept(value);
}

export function validateYearMonth(value) {
  if (typeof value !== "string") {
    return reject("INVALID_YEAR_MONTH");
  }
  const match = YEAR_MONTH_PATTERN.exec(value);
  if (!match) {
    return reject("INVALID_YEAR_MONTH");
  }
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    return reject("INVALID_YEAR_MONTH");
  }
  return accept(value);
}

export function validateAcquisitionType(value) {
  if (typeof value !== "string" || !ACQUISITION_TYPES.has(value)) {
    return reject("INVALID_ACQUISITION_TYPE");
  }
  return accept(value);
}

export function validateWorkerPin(value) {
  if (typeof value !== "string" || !PIN_PATTERN.test(value)) {
    return reject("INVALID_PIN");
  }
  return accept(value);
}

const FORMULA_PATTERN = /^[=+\-@\t\r]/;

export function validatePurchaseUrl(value) {
  if (typeof value !== "string") {
    return reject("INVALID_URL");
  }
  if (value === "") {
    return accept("");
  }
  if (value.length > 2000) {
    return reject("TEXT_TOO_LONG");
  }
  if (FORMULA_PATTERN.test(value)) {
    return reject("FORMULA_INJECTION");
  }
  if (/[\u0000-\u0020]/.test(value)) {
    return reject("INVALID_URL");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return reject("INVALID_URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return reject("INVALID_URL");
  }
  if (url.username !== "" || url.password !== "") {
    return reject("INVALID_URL");
  }
  if (!url.hostname) {
    return reject("INVALID_URL");
  }
  return accept(value);
}

export function validateAcquisitionDateMonth(dateValue, monthValue) {
  const dateEmpty = dateValue === "";
  const monthEmpty = monthValue === "";
  if (typeof dateValue !== "string" || typeof monthValue !== "string") {
    return reject("DATE_MONTH_MISMATCH");
  }
  if (dateEmpty && monthEmpty) {
    return accept({ acquisitionDate: "", acquisitionMonth: "" });
  }
  if (dateEmpty || monthEmpty) {
    return reject("DATE_MONTH_MISMATCH");
  }
  const date = validateDate(dateValue);
  if (!date.ok) {
    return date;
  }
  const month = validateYearMonth(monthValue);
  if (!month.ok) {
    return month;
  }
  if (date.value.slice(0, 7) !== month.value) {
    return reject("DATE_MONTH_MISMATCH");
  }
  return accept({
    acquisitionDate: date.value,
    acquisitionMonth: month.value,
  });
}
