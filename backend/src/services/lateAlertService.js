import Attendance from "../models/attendanceModel.js";

// Sends a WhatsApp message to an employee who badged in late, through a self-hosted gateway.
// Two gateways are supported, picked with WHATSAPP_PROVIDER (default "openwa"):
//   openwa  OpenWA (https://github.com/rmyndharis/OpenWA, POST /api/sessions/:id/messages/send-text)
//   gowa    go-whatsapp-web-multidevice (https://github.com/aldinokemal/go-whatsapp-web-multidevice,
//           POST /send/message). Unofficial WhatsApp Web protocol: use a dedicated number.
//
// Off unless WHATSAPP_LATE_ALERTS_ENABLED=true (Tasty only) and the chosen gateway is configured:
//   OpenWA:
//     OPENWA_API_URL      e.g. http://127.0.0.1:2785      (no trailing slash)
//     OPENWA_API_KEY      an OPERATOR key scoped to the one session
//     OPENWA_SESSION_ID   id of the linked WhatsApp session
//   GOWA:
//     GOWA_API_URL        e.g. http://127.0.0.1:3000      (no trailing slash)
//     GOWA_BASIC_AUTH     optional "user:pass" (the gateway's APP_BASIC_AUTH)
//     GOWA_DEVICE_ID      optional, only when several devices are linked
// Optional:
//   WHATSAPP_DEFAULT_COUNTRY_CODE   default 971 - for phone numbers saved in local format (05x...)
//   WHATSAPP_LATE_MAX_AGE_MINUTES   default 120 - only check-ins this recent are messaged, so a
//                                   Sync that rebuilds old days never messages anyone about them
//   WHATSAPP_SEND_DELAY_MS          default 4000 - gap between two sends (WhatsApp ban risk)
//
// Never throws into the caller: a down gateway must not break attendance processing. The outcome
// is stored on attendance.lateNotice, which also makes it once-per-row.

const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;

// English, Hindi and Malayalam in one message. {durationEn}/{durationHi}/{durationMl} are the late time
// written as hours + minutes ("1 hour 45 minutes") in each language. {minutes} and {minutesWord} still
// work for a custom WHATSAPP_LATE_TEMPLATE.
const DEFAULT_TEMPLATE = [
  "Dear {name},",
  "",
  "Hope you're doing well!",
  "Your attendance is recorded {durationEn} after your scheduled reporting time. Please ensure punctuality.",
  "",
  "Thank you for your cooperation.",
  "HR Team.",
  "",
  "",
  "प्रिय {name},",
  "",
  "आशा है आप ठीक होंगे!",
  "",
  "आपकी उपस्थिति निर्धारित रिपोर्टिंग समय से {durationHi} देर से दर्ज की गई है। कृपया भविष्य में समय पर आने का ध्यान रखें।",
  "",
  "आपके सहयोग के लिए धन्यवाद।",
  "",
  "HR Team",
  "",
  "",
  "പ്രിയ {name},",
  "",
  "സുഖമായിരിക്കുന്നുവെന്ന് വിശ്വസിക്കുന്നു!",
  "",
  "നിങ്ങളുടെ ഹാജർ നിശ്ചയിച്ച റിപ്പോർട്ടിംഗ് സമയത്തേക്കാൾ {durationMl} വൈകിയാണ് രേഖപ്പെടുത്തിയിരിക്കുന്നത്. ദയവായി ഭാവിയിൽ കൃത്യസമയത്ത് ജോലിക്ക് എത്താൻ ശ്രദ്ധിക്കുക.",
  "",
  "നിങ്ങളുടെ സഹകരണത്തിന് നന്ദി.",
  "",
  "HR Team"
].join("\n");

// Which gateway sends the message. Anything other than "gowa" keeps the original OpenWA behaviour.
export const getWhatsAppProvider = () =>
  String(process.env.WHATSAPP_PROVIDER || "openwa").trim().toLowerCase() === "gowa" ? "gowa" : "openwa";

export const isLateAlertEnabled = () => {
  if (process.env.WHATSAPP_LATE_ALERTS_ENABLED !== "true") return false;
  if (getWhatsAppProvider() === "gowa") return !!process.env.GOWA_API_URL;
  return !!(process.env.OPENWA_API_URL && process.env.OPENWA_API_KEY && process.env.OPENWA_SESSION_ID);
};

// "+971 54 317 2131" / "0543172131" / "543172131" / "00971543172131" -> "971543172131"
// Numbers saved with their own country code (+91..., +971...) are kept as they are. Returns null
// when it cannot be a phone number.
export const normalizeWhatsAppNumber = (phone, defaultCountryCode = process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || "971") => {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = defaultCountryCode + digits.slice(1);
  else if (digits.length <= 9) digits = defaultCountryCode + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
};

// Late time as "45 minutes" / "1 hour 45 minutes" / "2 hours" in each language. Under an hour stays
// in minutes. Hindi and Malayalam words do not change with the number.
const DURATION_WORDS = {
  en: { hour: ["hour", "hours"], minute: ["minute", "minutes"] },
  hi: { hour: ["घंटा", "घंटे"], minute: ["मिनट", "मिनट"] },
  ml: { hour: ["മണിക്കൂർ", "മണിക്കൂർ"], minute: ["മിനിറ്റ്", "മിനിറ്റ്"] }
};

export const formatLateDuration = (totalMinutes, lang = "en") => {
  const words = DURATION_WORDS[lang] || DURATION_WORDS.en;
  const total = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  const part = (n, pair) => `${n} ${pair[n === 1 ? 0 : 1]}`;
  if (hours === 0) return part(mins, words.minute);
  if (mins === 0) return part(hours, words.hour);
  return `${part(hours, words.hour)} ${part(mins, words.minute)}`;
};

export const buildLateMessage = (name, minutes, template = process.env.WHATSAPP_LATE_TEMPLATE || DEFAULT_TEMPLATE) =>
  template
    .replace(/\{name\}/g, (name || "Employee").trim())
    .replace(/\{durationEn\}/g, formatLateDuration(minutes, "en"))
    .replace(/\{durationHi\}/g, formatLateDuration(minutes, "hi"))
    .replace(/\{durationMl\}/g, formatLateDuration(minutes, "ml"))
    .replace(/\{minutes\}/g, String(minutes))
    .replace(/\{minutesWord\}/g, minutes === 1 ? "minute" : "minutes");

// One send at a time with a pause between them, so 15 late staff in one sync are not a burst.
let sendChain = Promise.resolve();
const enqueue = (task) => {
  const run = sendChain.then(task, task);
  sendChain = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, parseInt(process.env.WHATSAPP_SEND_DELAY_MS) || 4000)));
  return run;
};

const sendViaOpenWA = async (number, text, idempotencyKey) => {
  const base = process.env.OPENWA_API_URL.replace(/\/+$/, "");
  const response = await fetch(`${base}/api/sessions/${encodeURIComponent(process.env.OPENWA_SESSION_ID)}/messages/send-text`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": process.env.OPENWA_API_KEY,
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({ chatId: `${number}@c.us`, text }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  if (!response.ok) {
    let detail = "";
    try { detail = JSON.stringify(await response.json()); } catch { /* no body */ }
    throw new Error(`OpenWA HTTP ${response.status}${detail ? ` ${detail.slice(0, 300)}` : ""}`);
  }
};

// go-whatsapp-web-multidevice: POST /send/message { phone, message }. A 2xx whose JSON body says
// something other than code "SUCCESS" is still a failure.
const sendViaGowa = async (number, text) => {
  const base = process.env.GOWA_API_URL.replace(/\/+$/, "");
  const headers = { "Content-Type": "application/json" };
  if (process.env.GOWA_BASIC_AUTH) {
    headers.Authorization = `Basic ${Buffer.from(process.env.GOWA_BASIC_AUTH).toString("base64")}`;
  }
  if (process.env.GOWA_DEVICE_ID) headers["X-Device-Id"] = process.env.GOWA_DEVICE_ID;

  const response = await fetch(`${base}/send/message`, {
    method: "POST",
    headers,
    body: JSON.stringify({ phone: `${number}@s.whatsapp.net`, message: text }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  let body = null;
  try { body = await response.json(); } catch { /* no JSON body */ }
  if (!response.ok || (body && body.code && String(body.code).toUpperCase() !== "SUCCESS")) {
    const detail = body ? JSON.stringify(body).slice(0, 300) : "";
    throw new Error(`GOWA HTTP ${response.status}${detail ? ` ${detail}` : ""}`);
  }
};

const sendText = (number, text, idempotencyKey) =>
  getWhatsAppProvider() === "gowa" ? sendViaGowa(number, text) : sendViaOpenWA(number, text, idempotencyKey);

const describeError = (error) => {
  const cause = error.cause?.code || error.cause?.message;
  return `${error.message}${cause ? ` (${cause})` : ""}`;
};

/**
 * Messages an employee about a late check-in, once per attendance row.
 *
 * @param {Object} args
 * @param {Object} args.attendanceId  the Attendance row's _id
 * @param {Object} args.employee      needs { name, phone, status }
 * @param {number} args.minutesLate   minutes after the reporting time
 * @param {Date}   args.checkedInAt   the check-in punch's timestamp
 * @returns {Promise<string>} what happened: SENT | FAILED | SKIPPED | "IGNORED" (nothing recorded)
 */
export const notifyLateArrival = async ({ attendanceId, employee, minutesLate, checkedInAt }) => {
  try {
    if (!isLateAlertEnabled() || !attendanceId || !(minutesLate > 0)) return "IGNORED";

    // Old check-ins (a Sync rebuilding history) are never messaged about.
    const maxAgeMs = (parseInt(process.env.WHATSAPP_LATE_MAX_AGE_MINUTES) || 120) * 60 * 1000;
    if (!checkedInAt || Date.now() - new Date(checkedInAt).getTime() > maxAgeMs) return "IGNORED";
    if (employee?.status && employee.status !== "Active") return "IGNORED";

    // Claim the row: only one caller can move it from "no notice" (or a FAILED one with attempts
    // left) to PENDING, so overlapping syncs cannot send twice.
    const claimed = await Attendance.findOneAndUpdate(
      {
        _id: attendanceId,
        $or: [
          { "lateNotice.status": { $exists: false } },
          { "lateNotice.status": "FAILED", "lateNotice.attempts": { $lt: MAX_ATTEMPTS } }
        ]
      },
      { $set: { "lateNotice.status": "PENDING", "lateNotice.minutesLate": minutesLate, "lateNotice.at": new Date() }, $inc: { "lateNotice.attempts": 1 } },
      { new: true }
    );
    if (!claimed) return "IGNORED";

    const finish = async (status, message, to) => {
      await Attendance.updateOne(
        { _id: attendanceId },
        { $set: { "lateNotice.status": status, "lateNotice.message": message, "lateNotice.to": to || null, "lateNotice.at": new Date() } }
      );
      return status;
    };

    const number = normalizeWhatsAppNumber(employee?.phone);
    if (!number) return finish("SKIPPED", employee?.phone ? `Phone number "${employee.phone}" is not usable` : "Employee has no phone number");

    const text = buildLateMessage(employee.name, minutesLate);
    try {
      await enqueue(() => sendText(number, text, `late-${attendanceId}`));
      console.log(`[LateAlert] Sent to ${employee.name} (${number}): ${minutesLate} min late`);
      return finish("SENT", text, number);
    } catch (error) {
      const reason = describeError(error);
      console.warn(`[LateAlert] Could not message ${employee.name} (${number}): ${reason}`);
      return finish("FAILED", reason, number);
    }
  } catch (error) {
    console.error("[LateAlert] Unexpected error:", error.message);
    return "IGNORED";
  }
};
