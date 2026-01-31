const crypto = require("crypto");

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  };
}

function safeString(value) {
  if (!value) return "";
  return String(value).trim();
}

function toE164(phone) {
  const digits = safeString(phone).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.length === 10) return `+1${digits}`;
  return digits;
}

function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function addMinutes(date, minutes) {
  const next = new Date(date);
  next.setUTCMinutes(next.getUTCMinutes() + minutes);
  return next;
}

function nowIso() {
  return new Date().toISOString();
}

function getRawBody(event) {
  if (!event || event.body === undefined || event.body === null) return "";
  if (event.isBase64Encoded) {
    return Buffer.from(event.body, "base64").toString("utf8");
  }
  return event.body;
}

function parseJsonBody(event) {
  const raw = getRawBody(event);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (error) {
    return {};
  }
}

module.exports = {
  jsonResponse,
  safeString,
  toE164,
  sha256Hex,
  addDays,
  addMinutes,
  nowIso,
  getRawBody,
  parseJsonBody
};
