/**
 * One-off catch-up for the WhatsApp late alert (services/lateAlertService.js).
 *
 * The live alert only messages check-ins from the last WHATSAPP_LATE_MAX_AGE_MINUTES. When the
 * alert was switched on late, staff already marked Late that day never got a message. This sends
 * it to them once, for rows that have no lateNotice yet, or whose earlier try FAILED (max 3 tries). Never a second message to anyone already SENT.
 *
 *   node src/scripts/sendLateAlertsNow.js --date=2026-12-12            preview only, sends nothing
 *   node src/scripts/sendLateAlertsNow.js --date=2026-12-12 --send     really sends
 *   add --code=T35 to limit to one employee.
 *
 * Needs the same .env as the backend (DB_URL + WHATSAPP_* / GOWA_*).
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Attendance from "../models/attendanceModel.js";
import Employee from "../models/employeeModel.js";
import { getShiftRules, calculateLateMinutes } from "../utils/attendanceUtils.js";
import { isLateAlertEnabled, normalizeWhatsAppNumber, buildLateMessage, notifyLateArrival } from "../services/lateAlertService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1]?.trim();
const SEND = process.argv.includes("--send");
const DATE = arg("date");
const CODE = arg("code");

if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE || "")) {
  console.error("Usage: node src/scripts/sendLateAlertsNow.js --date=YYYY-MM-DD [--code=T35] [--send]");
  process.exit(1);
}

await mongoose.connect(process.env.DB_URL);
try {
  if (SEND && !isLateAlertEnabled()) {
    console.error("Late alerts are not enabled in .env (WHATSAPP_LATE_ALERTS_ENABLED / GOWA_API_URL). Nothing sent.");
    process.exit(1);
  }

  const rows = await Attendance.find({
    date: DATE,
    status: "Late",
    checkIn: { $nin: [null, ""] },
    $or: [
      { "lateNotice.status": { $exists: false } },
      { "lateNotice.status": "FAILED", "lateNotice.attempts": { $lt: 3 } }
    ]
  }).populate("employee");

  console.log(`${DATE}: ${rows.length} late row(s) without a delivered message. Mode: ${SEND ? "SEND" : "PREVIEW (add --send to send)"}\n`);

  const rulesCache = new Map();
  let sent = 0;
  for (const row of rows) {
    const emp = row.employee;
    if (!emp || (CODE && emp.code !== CODE)) continue;
    if (!rulesCache.has(row.shift)) rulesCache.set(row.shift, await getShiftRules(row.shift));
    const minutes = calculateLateMinutes(row.checkIn, rulesCache.get(row.shift));
    const number = normalizeWhatsAppNumber(emp.phone);
    console.log(`${emp.code}  ${emp.name}  in ${row.checkIn}  ${minutes} min late  ->  ${number || `NO USABLE PHONE (${emp.phone || "empty"})`}`);
    if (!SEND) continue;
    // checkedInAt = now: this is a deliberate catch-up, so the "recent check-ins only" guard is bypassed.
    const result = await notifyLateArrival({ attendanceId: row._id, employee: emp, minutesLate: minutes, checkedInAt: new Date() });
    console.log(`        ${result}`);
    if (result === "SENT") sent++;
  }
  if (!SEND) console.log("\nPreview only. Message text example:\n\n" + buildLateMessage("NAME", 15));
  else console.log(`\nDone. Sent ${sent}. Check lateNotice.status on the rows for SENT / FAILED / SKIPPED.`);
} finally {
  await mongoose.disconnect();
}
