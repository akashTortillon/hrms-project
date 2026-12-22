import Master from "../models/masterModel.js";
import Employee from "../models/employeeModel.js";
import Request from "../models/requestModel.js";
import User from "../models/userModel.js";
import SystemSettings from "../models/systemSettingsModel.js";
import { escapeRegex } from "./stringUtils.js";

// Helper: Parse time to minutes (HH:MM) -> minutes
export const toMinutes = (time) => {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// Assigns a punch to the correct "shift day" instead of its own raw calendar date.
// For a same-day shift (start <= end) this is just dateStr. For an overnight shift
// (start > end, e.g. "Flexible" 05:00->03:00) a punch after midnight but before the
// shift's end time is really the tail end of the PREVIOUS day's shift, not the start of
// a new one on its own calendar date - bucketing by raw calendar date splits one shift
// occurrence's check-in and check-out across two Attendance rows. Punches that fall in
// the dead zone between one shift's end and the next one's start (rare - late checkout
// or early arrival) are resolved by punch type: OUT extends the previous shift-day's
// grace period, IN belongs to the shift about to start today.
export const computeShiftDayBucket = (dateStr, timeStr, transactionType, rules) => {
  const startMin = toMinutes(rules.start);
  const endMin = toMinutes(rules.end);
  if (startMin <= endMin) return dateStr; // same-day shift, no adjustment needed

  const oneDayBack = () => {
    const d = new Date(`${dateStr}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().split("T")[0];
  };

  const punchMin = toMinutes(timeStr);
  if (punchMin >= startMin) return dateStr;
  if (punchMin < endMin) return oneDayBack();
  return transactionType === "OUT" ? oneDayBack() : dateStr;
};

// Sortable position of a check-out within its shift-day: a next-day check-out (01:18 after a
// 09:00 start) is LATER than a same-day one (22:00), which plain "HH:MM" string order gets wrong.
export const checkOutOrderKey = (time, nextDay = false) => (nextDay ? 24 * 60 : 0) + toMinutes(time);

// For manual entries (no punch dates to look at): a check-out earlier on the clock than the
// check-in can only be the next calendar day - same assumption calculateDuration makes.
export const isCheckOutNextDay = (checkIn, checkOut) =>
  !!(checkIn && checkOut && toMinutes(checkOut) < toMinutes(checkIn));

// UAE local "today" (UTC+4, no DST) as YYYY-MM-DD - the calendar day attendance rows are
// bucketed onto. Shared by the processor, the Incomplete sweep and the mass-complete flow.
export const getUaeTodayDateStr = () => {
  const uaeNow = new Date(Date.now() + 4 * 60 * 60 * 1000);
  return uaeNow.toISOString().split("T")[0];
};

// Shifts YYYY-MM-DD by a whole number of days (calendar arithmetic in UTC, so no DST drift).
export const shiftDateStr = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
};

// Helper: Calculate duration between two times in HH:MM format
export const calculateDuration = (start, end) => {
  if (!start || !end) return null;
  const startMin = toMinutes(start);
  const endMin = toMinutes(end);
  let duration = endMin - startMin;
  if (duration < 0) duration += 24 * 60; // Handle overnight

  const h = Math.floor(duration / 60);
  const m = duration % 60;
  return `${h}h ${m}m`;
};

/**
 * Get Shift Rules from Master
 */
export const getShiftRules = async (shiftName) => {
  // Case-insensitive, whitespace-trimmed match - employee.shift is free-text and
  // the Shift Master's own name field has no dropdown/enum tying it to that value,
  // so a rename, typo, or trailing space silently missed this exact-match lookup
  // and fell all the way through to the hardcoded 09:00/09:15 default below with
  // no indication anywhere - e.g. an employee whose real shift starts at 10:30
  // would show "Late" at both 9:59 AND 10:30, purely because they were silently
  // running against the wrong shift's rules.
  const trimmedName = String(shiftName || "").trim();
  const shiftMaster = trimmedName
    ? await Master.findOne({ type: "SHIFT", name: new RegExp(`^${escapeRegex(trimmedName)}$`, "i") })
    : null;
  if (shiftMaster && shiftMaster.metadata) {
    const meta = shiftMaster.metadata;
    if (!meta.startTime) {
      console.warn(`[attendanceUtils] Shift Master "${shiftMaster.name}" has no startTime configured - falling back to 09:00. Check Masters > HR Management > Shift.`);
    }
    // Extract buffers from latePolicy if available, otherwise fallback to buffers or lateLimit
    let buffers = [];
    if (meta.latePolicy && Array.isArray(meta.latePolicy)) {
      buffers = meta.latePolicy.map(p => p.time).filter(t => t);
    } else {
      buffers = meta.buffers || [meta.lateLimit || "09:15"];
    }

    return {
      start: meta.startTime || "09:00",
      end: meta.endTime || "18:00",
      lateLimit: meta.lateLimit || "09:15",
      latePolicy: meta.latePolicy || [],
      buffers: buffers.length > 0 ? buffers : ["09:15"]
    };
  }
  console.warn(`[attendanceUtils] No Shift Master found matching "${shiftName}" - falling back to default shift rules (09:00-18:00, late limit 09:15). Check Masters > HR Management > Shift for a name/casing mismatch.`);
  // `unresolved: true` tells callers this is a guessed default, not the employee's
  // real configured schedule - a mismatched/misspelled employee.shift value was
  // previously still compared against this hardcoded 09:00/09:15 default and could
  // mark someone "Late" purely because their real shift (e.g. starting at 10:30)
  // never matched any Shift Master, not because they were actually late. Callers
  // should skip the Late determination entirely when this flag is set.
  return { start: "09:00", end: "18:00", lateLimit: "09:15", buffers: ["09:15"], latePolicy: [], unresolved: true };
};

export const calculateLateTier = (checkInTime, rules) => {
  if (!checkInTime) return 0;

  // Overnight shifts (e.g. "Flexible" start 05:00) can have late-policy tiers that
  // land after midnight - "Flexible"'s tiers are 13:15 -> 13:30 -> 02:00 (next day,
  // the harshest tier). Sorting those as plain minutes-of-day puts "02:00" (120) FIRST
  // since it's numerically smallest, even though it's chronologically LAST relative to
  // the shift's own start - making 02:00 the on-time cutoff instead of 13:15 and
  // pushing every legitimately-on-time check-in into "Late". Normalize any time earlier
  // than the shift's start into "next day" space before comparing, same fix as
  // computeShiftDayBucket uses for punch bucketing. No-op for same-day shifts, where
  // every buffer is already >= start.
  const shiftStartMin = toMinutes(rules.start);
  const normalize = (t) => {
    const m = toMinutes(t);
    return m < shiftStartMin ? m + 24 * 60 : m;
  };

  // The comment above only reasoned about BUFFERS, but this same normalize() was
  // also applied unconditionally to checkInTime - for an ORDINARY same-day shift
  // (e.g. 10:30-19:30), any check-in before the shift's own start (someone simply
  // arriving early, or exactly on time at 09:59/10:00 for a 10:30 shift) has
  // checkInMin < shiftStartMin too, so it got pushed into "next day" space and
  // compared as if arriving ~24h late - the exact "Late at 9:59 for a 10:30 shift"
  // bug this was meant to fix, just relocated from the wrong-shift-lookup bug to
  // here. Only genuinely overnight-spanning shifts (end time wraps past midnight,
  // i.e. end <= start) need the check-in itself normalized; for a normal same-day
  // shift, arriving before start is unambiguously on time.
  const shiftEndMin = rules.end ? toMinutes(rules.end) : null;
  const isOvernightShift = shiftEndMin !== null && shiftEndMin <= shiftStartMin;
  const checkInMin = isOvernightShift ? normalize(checkInTime) : toMinutes(checkInTime);

  // Ensure we have at least one buffer
  const buffers = rules.buffers || [rules.lateLimit];
  if (buffers.length === 0) return 0;

  // Convert all buffers to minutes
  const bufferMins = buffers.map(normalize).sort((a, b) => a - b);

  if (checkInMin <= bufferMins[0]) return 0; // On Time

  if (bufferMins.length === 1) return 1; // Only 1 buffer defined, so simple Late

  if (checkInMin <= bufferMins[1]) return 1; // Between Buf1 and Buf2
  if (bufferMins.length === 2) return 2; // > Buf2, limit reached

  if (checkInMin <= bufferMins[2]) return 2; // Between Buf2 and Buf3

  return 3; // > Buf3
};

// Builds a Set of "YYYY-MM-DD" strings from a SystemSettings.holidays array. Pulled out
// as a pure function (no DB call) so payrollController can reuse it against a
// `settings` object it already fetched, instead of re-deriving this Set with its own
// copy of the date-matching logic.
//
// Uses getUTC* getters, not local-timezone getters. holidays[].date is a bare
// "YYYY-MM-DD" from a <input type="date">, which the JS Date parser reads as UTC
// midnight - reading it back with local getters is only correct if the server
// process's OS timezone happens to be UTC-or-later-same-day, and silently mislabels
// the holiday by one day otherwise. This is NOT the same situation as real biometric
// punch timestamps elsewhere in this codebase (see biometricSyncService.js's
// parseBioCloudTimestamp / this file's own UAE +4h anchor for those) - those are true
// moments-in-time that need a +4h shift to land on the correct UAE calendar day. A
// holiday date is already normalized to UTC midnight with no "real" time-of-day
// component, so a plain UTC read is both correct and simpler - do not add a +4h shift
// here, that would incorrectly push it a day in the other direction.
export const holidaySetFromHolidays = (holidays = []) => {
  const holidaySet = new Set();
  holidays.forEach(h => {
    if (h.date) {
      const d = new Date(h.date);
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      holidaySet.add(`${yyyy}-${mm}-${dd}`);
    }
  });
  return holidaySet;
};

// Helper: Get Holidays Set
// ---- Leave calendar helpers --------------------------------------------------------------
// A weekly off or company holiday that falls INSIDE an approved leave period is not a leave
// day: it is not counted, not debited from the leave wallet and gets no "On Leave" row.
// All of these work on plain YYYY-MM-DD strings with UTC arithmetic so the result never
// depends on the server's timezone.

const ymdToUtcDate = (ymd) => new Date(`${String(ymd).slice(0, 10)}T00:00:00Z`);

export const addDaysYMD = (ymd, days) => {
  const d = ymdToUtcDate(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
};

// Weekly-off test for a YYYY-MM-DD string (same rules as isWeekOff, UTC weekday).
export const isWeekOffYMD = (ymd, employee, systemDefault = {}) =>
  isWeekOff({ getDay: () => ymdToUtcDate(ymd).getUTCDay() }, employee, systemDefault);

// Holiday set + company default week-off settings, loaded once per request.
export const getLeaveCalendarContext = async () => {
  const settings = await SystemSettings.findOne().select("holidays defaultWorkingDayType defaultWeekOffDays leaveCountsOffDays");
  return {
    holidaySet: holidaySetFromHolidays(settings?.holidays || []),
    // System Settings > "Count weekly offs & holidays inside leave": every calendar day is a leave day
    countOffDays: settings?.leaveCountsOffDays === true,
    systemDefault: {
      workingDayType: settings?.defaultWorkingDayType,
      weekOffDays: settings?.defaultWeekOffDays
    }
  };
};

// The dates inside [fromYMD, toYMD] that really count as leave (not weekly off, not holiday).
export const listLeaveDates = (fromYMD, toYMD, employee, ctx = {}) => {
  const from = String(fromYMD || "").slice(0, 10);
  const to = String(toYMD || fromYMD || "").slice(0, 10);
  if (!from || ymdToUtcDate(from).toString() === "Invalid Date" || ymdToUtcDate(to).toString() === "Invalid Date" || to < from) {
    return [];
  }
  const holidaySet = ctx.holidaySet || new Set();
  const dates = [];
  for (let d = from; d <= to; d = addDaysYMD(d, 1)) {
    if (!ctx.countOffDays && holidaySet.has(d)) continue;
    if (!ctx.countOffDays && isWeekOffYMD(d, employee, ctx.systemDefault)) continue;
    dates.push(d);
    if (dates.length > 400) break; // safety net against absurd ranges
  }
  return dates;
};

// Leave-day count for a request. Half-day = 0.5 on the start date (0 if that date is a
// weekly off/holiday). Returns { days, dates }.
export const countLeaveDays = (fromYMD, toYMD, employee, ctx = {}, { isHalfDay = false } = {}) => {
  if (isHalfDay) {
    const dates = listLeaveDates(fromYMD, fromYMD, employee, ctx);
    return { days: dates.length ? 0.5 : 0, dates };
  }
  const dates = listLeaveDates(fromYMD, toYMD, employee, ctx);
  return { days: dates.length, dates };
};

// First `count` leave dates starting at fromYMD (used when HR approves fewer/more days than
// requested): walks forward day by day, skipping weekly offs/holidays.
export const leaveDatesForCount = (fromYMD, count, employee, ctx = {}) => {
  const holidaySet = ctx.holidaySet || new Set();
  const dates = [];
  let d = String(fromYMD).slice(0, 10);
  for (let guard = 0; dates.length < Math.ceil(count) && guard < 800; guard++, d = addDaysYMD(d, 1)) {
    if (!ctx.countOffDays && (holidaySet.has(d) || isWeekOffYMD(d, employee, ctx.systemDefault))) continue;
    dates.push(d);
  }
  return dates;
};

export const getHolidaysSet = async () => {
  const settings = await SystemSettings.findOne();
  return holidaySetFromHolidays(settings?.holidays || []);
};

// True if `dateObj` falls on one of the given employee's recurring weekly off-days,
// under their Working Day Type (see employeeModel.js for the 0/2/4/8 meanings).
// `systemDefault` is the company-wide fallback shape { workingDayType, weekOffDays }
// (typically SystemSettings' defaultWorkingDayType/defaultWeekOffDays), used only when
// the employee has no explicit value of their own.
//
// Type 0 (no days off) and type 2 (flexible monthly allowance, not tied to any
// weekday) both always return false here - neither is a "this specific calendar day
// is structurally off" fact. Type 2's allowance is handled separately, after the
// per-day loop, by applyMonthlyFlexQuota() below - it can't be decided per-day in
// isolation since it's a monthly budget, not a fixed pattern.
export const isWeekOff = (dateObj, employee, systemDefault = {}) => {
  const type = employee?.workingDayType ?? systemDefault?.workingDayType ?? 4;
  if (type === 0 || type === 2) return false;

  const days = (employee?.weekOffDays && employee.weekOffDays.length)
    ? employee.weekOffDays
    : ((systemDefault?.weekOffDays && systemDefault.weekOffDays.length) ? systemDefault.weekOffDays : [0]);
  return days.includes(dateObj.getDay());
};

// For workingDayType===2 (flexible monthly allowance): walks a period's day-by-day
// status array in date order and converts up to `quotaDays` of the FIRST plain
// "ABSENT" days (no attendance record, not on leave, not a holiday - i.e. genuinely
// unaccounted-for days) into "FLEX_OFF" - a paid status, excluded from the
// deduction basis, same treatment as WEEKEND/HOLIDAY. This is deliberately
// first-come-first-served: the employee doesn't need to file a leave request for
// these, the system just doesn't penalize their first N no-shows each period.
// `dayStatuses` entries are mutated in place; callers should already have them
// sorted chronologically (both attendanceController.js and payrollController.js
// build them in date order).
// `absentStatus`/`flexStatus` are configurable because payrollController.js and
// attendanceController.js use two different status-string casing conventions
// (upper-case 'ABSENT'/'FLEX_OFF' vs display Title-Case "Absent"/"Flex Off") - this
// helper stays agnostic to which one a given caller uses.
export const applyMonthlyFlexQuota = (dayStatuses, quotaDays, { absentStatus = "ABSENT", flexStatus = "FLEX_OFF" } = {}) => {
  if (!quotaDays || quotaDays <= 0) return dayStatuses;
  let remaining = quotaDays;
  for (const day of dayStatuses) {
    if (remaining <= 0) break;
    if (day.status === absentStatus) {
      day.status = flexStatus;
      remaining -= 1;
    }
  }
  return dayStatuses;
};

// Get Map of Approved Leaves for Multiple Employees
export const getApprovedLeavesMap = async (employees) => {
  const emailToEmpId = {};
  const emails = [];
  employees.forEach(emp => {
    if (emp.email) {
      emailToEmpId[emp.email] = emp._id.toString();
      emails.push(emp.email);
    }
  });

  const users = await User.find({ email: { $in: emails } });
  const userIdToEmpId = {};
  const userIds = [];
  users.forEach(u => {
    userIdToEmpId[u._id.toString()] = emailToEmpId[u.email];
    userIds.push(u._id);
  });

  const requests = await Request.find({
    userId: { $in: userIds },
    requestType: "LEAVE",
    status: "APPROVED"
  });

  const map = {}; // empId -> [{start, end}]
  requests.forEach(req => {
    const details = req.details || {};
    const startDate = details.startDate || details.fromDate;
    const endDate = details.endDate || details.toDate;

    if (startDate && endDate) {
      const empId = userIdToEmpId[req.userId.toString()];
      if (empId) {
        if (!map[empId]) map[empId] = [];
        const s = new Date(startDate);
        const e = new Date(endDate);
        s.setHours(0, 0, 0, 0);
        e.setHours(23, 59, 59, 999);
        map[empId].push({
          start: s,
          end: e,
          leaveType: details.leaveType || details.leaveTypeId || "Unpaid Leave"
        });
      }
    }
  });
  return map;
};

// Get Set of EmployeeIDs who are on APPROVED LEAVE for a specific date
export const getApprovedLeaves = async (date, employees) => {
  const onLeaveEmployeeIds = new Set();

  // 1. Map Employee Emails -> Employee IDs
  const emailToEmpId = {};
  const emails = [];
  employees.forEach(emp => {
    if (emp.email) {
      emailToEmpId[emp.email] = emp._id.toString();
      emails.push(emp.email);
    }
  });

  // 2. Find Users for these employees
  const users = await User.find({ email: { $in: emails } });
  const userIdToEmpId = {};
  const userIds = [];

  users.forEach(u => {
    userIdToEmpId[u._id.toString()] = emailToEmpId[u.email];
    userIds.push(u._id);
  });

  // 3. Find APPROVED LEAVE Requests for these users
  const requests = await Request.find({
    userId: { $in: userIds },
    requestType: "LEAVE",
    status: "APPROVED"
  });

  // 4. Check date overlap
  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);

  requests.forEach(req => {
    if (req.details && req.details.startDate && req.details.endDate) {
      const start = new Date(req.details.startDate);
      const end = new Date(req.details.endDate);
      start.setHours(0, 0, 0, 0);
      end.setHours(0, 0, 0, 0);

      if (targetDate >= start && targetDate <= end) {
        const empId = userIdToEmpId[req.userId.toString()];
        if (empId) onLeaveEmployeeIds.add(empId);
      }
    }
  });

  return onLeaveEmployeeIds;
};

// Check if a date is within any leave range
export const isLeave = (empId, dateStr, map) => {
  const ranges = map[empId.toString()];
  if (!ranges) return false;
  const d = new Date(dateStr);
  d.setHours(12, 0, 0, 0); // Mid-day check
  for (const r of ranges) {
    if (d >= r.start && d <= r.end) return true;
  }
  return false;
};
