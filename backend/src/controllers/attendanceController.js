// import Attendance from "../models/attendanceModel.js";
// import Employee from "../models/employeeModel.js";

// /**
//  * GET daily attendance
//  * /api/attendance?date=YYYY-MM-DD
//  */
// export const getDailyAttendance = async (req, res) => {
//   try {
//     const { date } = req.query;

//     if (!date) {
//       return res.status(400).json({ message: "Date is required" });
//     }

//     // Get all employees
//     const employees = await Employee.find().sort({ code: 1 });

//     // Get attendance for the date
//     const attendanceRecords = await Attendance.find({ date }).populate(
//       "employee"
//     );

//     // Merge employees + attendance
//     const attendanceMap = {};
//     attendanceRecords.forEach((rec) => {
//       attendanceMap[rec.employee._id] = rec;
//     });

//     const result = employees.map((emp) => {
//       const record = attendanceMap[emp._id];

//       return {
//         _id: record?._id || null,
//         employeeId: emp._id,
//         name: emp.name,
//         code: emp.code,
//         department: emp.department,
//         shift: record?.shift || "Day Shift",
//         checkIn: record?.checkIn || null,
//         checkOut: record?.checkOut || null,
//         workHours: record?.workHours || null,
//         status: record?.status || "Absent"
//       };
//     });


//     res.json(result);
//   } catch (error) {
//     console.error("Get daily attendance error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };

// /**
//  * CREATE attendance (auto-create if missing)
//  */
// export const markAttendance = async (req, res) => {
//   try {
//     const { employeeId, date, checkIn, checkOut, shift } = req.body;

//     const SHIFT_CONFIG = {
//       "Day Shift": { start: "08:00", end: "17:00", lateAfter: "08:00" },
//       "Night Shift": { start: "20:00", end: "05:00", lateAfter: "20:00" }
//     };

//     const toMinutes = (time) => {
//       const [h, m] = time.split(":").map(Number);
//       return h * 60 + m;
//     };

//     const normalize = (time, shiftStart) => {
//       let mins = toMinutes(time);
//       if (shiftStart >= 720 && mins < shiftStart) mins += 1440;
//       return mins;
//     };

//     let status = "Absent";
//     let workHours = null;

//     if (checkIn) {
//       const rule = SHIFT_CONFIG[shift || "Day Shift"];
//       const checkInMin = toMinutes(checkIn);
//       const lateMin = toMinutes(rule.lateAfter);
//       status = checkInMin <= lateMin ? "Present" : "Late";
//     }

//     if (checkIn && checkOut) {
//       const rule = SHIFT_CONFIG[shift || "Day Shift"];

//       let shiftStart = toMinutes(rule.start);
//       let shiftEnd = toMinutes(rule.end);

//       let inMin = normalize(checkIn, shiftStart);
//       let outMin = normalize(checkOut, shiftStart);

//       if (shiftEnd <= shiftStart) shiftEnd += 1440;

//       const actualStart = Math.max(inMin, shiftStart);
//       const actualEnd = Math.min(outMin, shiftEnd);

//       const minutes = Math.max(actualEnd - actualStart, 0);

//       const h = Math.floor(minutes / 60);
//       const m = minutes % 60;
//       workHours = `${h}h ${m}m`;
//     }

//     const attendance = await Attendance.findOneAndUpdate(
//       { employee: employeeId, date },
//       { 
//         employee: employeeId, 
//         date,
//         shift: shift || "Day Shift",
//         checkIn: checkIn || null,
//         checkOut: checkOut || null,
//         status,
//         workHours
//       },
//       { upsert: true, new: true }
//     );

//     res.status(201).json(attendance);
//   } catch (error) {
//     console.error("Mark attendance error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };



// export const updateAttendance = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { checkIn, checkOut, shift } = req.body;

//     const SHIFT_CONFIG = {
//       "Day Shift": { start: "08:00", end: "17:00", lateAfter: "08:00" },
//       "Night Shift": { start: "20:00", end: "05:00", lateAfter: "20:00" }
//     };

//     const toMinutes = (time) => {
//       const [h, m] = time.split(":").map(Number);
//       return h * 60 + m;
//     };

//     const normalize = (time, shiftStart) => {
//       let mins = toMinutes(time);
//       if (shiftStart >= 720 && mins < shiftStart) mins += 1440;
//       return mins;
//     };

//     let status = "Absent";
//     let workHours = null;

//     if (checkIn) {
//       const rule = SHIFT_CONFIG[shift];
//       const checkInMin = toMinutes(checkIn);
//       const lateMin = toMinutes(rule.lateAfter);
//       status = checkInMin <= lateMin ? "Present" : "Late";
//     }

//     if (checkIn && checkOut) {
//       const rule = SHIFT_CONFIG[shift];

//       let shiftStart = toMinutes(rule.start);
//       let shiftEnd = toMinutes(rule.end);

//       let inMin = normalize(checkIn, shiftStart);
//       let outMin = normalize(checkOut, shiftStart);

//       if (shiftEnd <= shiftStart) shiftEnd += 1440;

//       const actualStart = Math.max(inMin, shiftStart);
//       const actualEnd = Math.min(outMin, shiftEnd);

//       const minutes = Math.max(actualEnd - actualStart, 0);

//       const h = Math.floor(minutes / 60);
//       const m = minutes % 60;
//       workHours = `${h}h ${m}m`;
//     }

//     const updated = await Attendance.findByIdAndUpdate(
//       id,
//       { shift, checkIn, checkOut, status, workHours },
//       { new: true }
//     );

//     res.json(updated);
//   } catch (error) {
//     console.error("Update attendance error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };



import Attendance from "../models/attendanceModel.js";
import Employee from "../models/employeeModel.js";
import Master from "../models/masterModel.js";
import Request from "../models/requestModel.js";
import User from "../models/userModel.js";
import SystemSettings from "../models/systemSettingsModel.js";
import biometricSyncService from "../services/biometricSyncService.js";
import attendanceProcessor from "../services/attendanceProcessor.js";
import BiometricTransaction from "../models/biometricTransactionModel.js";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as XLSX from "xlsx";
import { displayEmployeeCode } from "../utils/employeeCode.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import {
  toMinutes,
  calculateDuration,
  getShiftRules,
  calculateLateTier,
  getHolidaysSet,
  getApprovedLeavesMap,
  getApprovedLeaves,
  isLeave,
  isWeekOff,
  holidaySetFromHolidays,
  applyMonthlyFlexQuota,
  getUaeTodayDateStr,
  shiftDateStr,
  isCheckOutNextDay
} from "../utils/attendanceUtils.js";

const DATE_STR_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 62;

// Resolves the list of YYYY-MM-DD days a monthly view/export covers. Either a calendar
// month (month + year) or an explicit from/to range - the range exists because attendance
// cycles don't follow calendar months (e.g. 22nd to 22nd). Returns { error } on bad input.
const resolveDateWindow = ({ month, year, from, to }) => {
  if (from || to) {
    if (!from || !to) return { error: "Both from and to dates are required" };
    const valid = (d) => DATE_STR_RE.test(d) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);
    if (!valid(from) || !valid(to)) return { error: "Dates must be valid YYYY-MM-DD values" };
    if (to < from) return { error: "'to' date must be on or after 'from' date" };
    const days = [];
    for (let d = from; d <= to; d = shiftDateStr(d, 1)) {
      days.push(d);
      if (days.length > MAX_RANGE_DAYS) return { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days` };
    }
    return { days, start: from, end: to, isRange: true };
  }

  if (!month || !year) return { error: "Month and Year are required" };
  const mm = String(month).padStart(2, "0");
  const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, "0")}`);
  return { days, start: days[0], end: days[days.length - 1], isRange: false };
};

/**
 * SYNC Biometrics
 * Manually trigger biometric data synchronization
 */
export const syncBiometrics = async (req, res) => {
  try {
    const { startDate, endDate } = req.body || {};
    const userId = req.user?._id;

    console.log(`[attendanceController] Manual sync triggered by user ${userId}. Range: ${startDate || "Default"} to ${endDate || "Default"}`);

    const result = await biometricSyncService.executeSyncJob(
      "MANUAL",
      startDate || null,
      endDate || null,
      userId
    );

    return res.status(200).json({
      success: true,
      message: "Sync completed successfully",
      data: result
    });
  } catch (error) {
    console.error("[attendanceController] Manual sync failed:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error during manual biometric synchronization"
    });
  }
};

/**
 * REPROCESS Biometrics
 * Re-runs attendanceProcessor over BiometricTransaction docs that already exist in the DB.
 * A normal sync (syncBiometrics) only feeds newly-fetched transactions into the processor -
 * a transaction that was already stored (e.g. from a prior sync) never gets reprocessed,
 * even if its resulting Attendance record was later deleted or never generated. This is the
 * recovery path for that gap: point it at a badge + date range and it regenerates Attendance
 * directly from whatever biometrictransactions already exist, no new BioCloud fetch involved.
 */
export const reprocessBiometrics = async (req, res) => {
  try {
    const { badgeNumber, startDate, endDate } = req.body || {};

    if (!startDate || !endDate) {
      return res.status(400).json({ message: "startDate and endDate are required (YYYY-MM-DD)" });
    }

    const query = {
      timestamp: {
        $gte: new Date(`${startDate}T00:00:00+04:00`),
        $lte: new Date(`${endDate}T23:59:59+04:00`)
      }
    };
    if (badgeNumber) {
      query.badgeNumber = badgeNumber.trim();
    }

    const transactions = await BiometricTransaction.find(query);

    console.log(`[attendanceController] Manual reprocess triggered by user ${req.user?._id}. Badge: ${badgeNumber || "ALL"}, Range: ${startDate} to ${endDate}, Found: ${transactions.length} transactions.`);

    const stats = await attendanceProcessor.processTransactions(transactions);
    await attendanceProcessor.markStaleLoneCheckinsIncomplete();

    return res.status(200).json({
      success: true,
      message: "Reprocess completed successfully",
      data: {
        transactionsFound: transactions.length,
        recordsCreated: stats.created,
        recordsUpdated: stats.updated,
        recordsSkipped: stats.skipped,
        unmappedBadges: stats.unmappedBadges
      }
    });
  } catch (error) {
    console.error("[attendanceController] Manual reprocess failed:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error during attendance reprocessing"
    });
  }
};

/**
 * GET daily attendance
 * /api/attendance?date=YYYY-MM-DD
 */
// Leave helpers are imported from attendanceUtils.js

/**
 * GET daily attendance
 * /api/attendance?date=YYYY-MM-DD
 */
export const getDailyAttendance = async (req, res) => {
  try {
    const { date, page = 1, limit = 10, status, search } = req.query;

    if (!date) {
      return res.status(400).json({ message: "Date is required" });
    }

    // Get employees (Personalized for users without VIEW_ALL_ATTENDANCE permission)
    const canViewAllAttendance = req.user.role === "Admin" || (req.user.permissions && (req.user.permissions.includes("ALL") || req.user.permissions.includes("VIEW_ALL_ATTENDANCE")));
    let employeeQuery = {};

    if (canViewAllAttendance) {
      employeeQuery.status = "Active";
    } else {
      if (!req.user.employeeId) {
        return res.status(403).json({ message: "Access Denied: No employee profile linked" });
      }

      // A Manager has neither ALL nor VIEW_ALL_ATTENDANCE, so previously fell into the
      // self-only branch below - meaning they could only ever see their OWN attendance,
      // never their direct reports'. Widen their scope to themselves + whoever they're
      // designatedManager for (same [user._id, user.employeeId] scope pattern used
      // elsewhere for manager-routing checks).
      const isManagerRole = req.user.role === "Manager" || req.user.permissions?.includes("APPROVE_MANAGER_REQUESTS");
      if (isManagerRole) {
        employeeQuery.status = "Active";
        const scope = [req.user._id, req.user.employeeId].filter(Boolean);
        const reports = await Employee.find({ designatedManager: { $in: scope } }).select("_id");
        employeeQuery._id = { $in: [req.user.employeeId, ...reports.map((r) => r._id)] };
      } else {
        // Pure self-view: show the employee's own attendance regardless of their
        // current Employee.status ("On Leave", "Onboarding", etc). The status
        // filter's purpose is to keep broad/admin lists to active staff only - it
        // was never meant to gate someone from seeing their own record, but doing
        // so unconditionally meant anyone whose status wasn't exactly "Active"
        // (e.g. a Manager-role employee marked something other than Active) got an
        // empty attendance view with no explanation.
        employeeQuery._id = req.user.employeeId;
      }
    }

    // Fetch ALL relevant employees to calculate global stats correctly
    const employees = await Employee.find(employeeQuery).sort({ code: 1 });

    // Get attendance for the date
    const attendanceRecords = await Attendance.find({ date })
      .populate("employee")
      .populate("editedBy", "name");

    // Get Approved Leaves for this date
    const leaveMap = await getApprovedLeavesMap(employees);

    // Weekly offs / company holidays: a day with no record that is the employee's off day or
    // a holiday is not "Absent" (and an approved leave never counts on such a day).
    const dailySettings = await SystemSettings.findOne().select("holidays defaultWorkingDayType defaultWeekOffDays");
    const dailyHolidaySet = holidaySetFromHolidays(dailySettings?.holidays || []);
    const dailyDefault = { workingDayType: dailySettings?.defaultWorkingDayType, weekOffDays: dailySettings?.defaultWeekOffDays };
    const dailyDate = new Date(date);

    // Merge
    const attendanceMap = {};
    attendanceRecords.forEach((rec) => {
      if (rec.employee) attendanceMap[rec.employee._id.toString()] = rec;
    });

    // 4️⃣ Process Merge to get Full List with Status
    let fullList = employees.map((emp) => {
      const record = attendanceMap[emp._id.toString()];
      const isProfileOnLeave = emp.status === "On Leave";
      const isHolidayToday = dailyHolidaySet.has(date);
      const isWeekOffToday = isWeekOff(dailyDate, emp, dailyDefault);
      const isRequestOnLeave = !isHolidayToday && !isWeekOffToday && isLeave(emp._id, date, leaveMap);

      let calculatedStatus;
      if (record) {
        calculatedStatus = (record.status === "On Leave" && (isHolidayToday || isWeekOffToday))
          ? (isHolidayToday ? "Holiday" : "Weekend")
          : record.status;
      } else if (isProfileOnLeave || isRequestOnLeave) {
        calculatedStatus = "On Leave";
      } else if (isHolidayToday) {
        calculatedStatus = "Holiday";
      } else if (isWeekOffToday) {
        calculatedStatus = "Weekend";
      } else {
        calculatedStatus = "Absent";
      }

      return {
        _id: record?._id || null,
        employeeId: emp._id,
        name: emp.name,
        code: emp.code,
        department: emp.department,
        branch: emp.branch,
        shift: record?.shift || emp.shift || "Day Shift",
        checkIn: record?.checkIn || "-",
        checkOut: record?.checkOut || "-",
        checkOutNextDay: !!record?.checkOutNextDay,
        workHours: record?.workHours || "-",
        status: calculatedStatus,
        avatar: emp.avatar,
        isManuallyEdited: record?.isManuallyEdited || false,
        editedBy: record?.editedBy || null,
        editedAt: record?.editedAt || null,
        editReason: record?.editReason || null
      };
    });

    // 5️⃣ Calculate Summary Stats (BEFORE filtering)
    const summary = {
      total: fullList.length,
      Present: 0,
      Absent: 0,
      Late: 0,
      Incomplete: 0,
      "On Leave": 0
    };

    fullList.forEach(item => {
      if (summary[item.status] !== undefined) {
        summary[item.status]++;
      } else {
        // Fallback for any other status, though essentially it should be one of the above
        summary[item.status] = (summary[item.status] || 0) + 1;
      }
    });

    // 6️⃣ Apply Filters (Search, Status, Department, Shift)
    if (search) {
      const q = search.toLowerCase();
      fullList = fullList.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q)
      );
    }

    if (status) {
      fullList = fullList.filter(item => item.status === status);
    }

    const { department, shift, branch } = req.query;
    if (department) {
      fullList = fullList.filter(item => item.department === department);
    }
    if (shift) {
      fullList = fullList.filter(item => item.shift === shift);
    }
    if (branch) {
      fullList = fullList.filter(item => item.branch === branch);
    }

    // 7️⃣ Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedData = fullList.slice(startIndex, endIndex);

    // 8️⃣ Final Response
    res.json({
      summary,
      pagination: {
        current: pageNum,
        limit: limitNum,
        totalRecords: fullList.length,
        totalPages: Math.ceil(fullList.length / limitNum)
      },
      data: paginatedData
    });

  } catch (error) {
    console.error("Get daily attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET Monthly Attendance
 * /api/attendance/monthly?month=MM&year=YYYY
 */
export const getMonthlyAttendance = async (req, res) => {
  try {
    const { month, year, from, to } = req.query;

    // Calendar month, or an explicit from/to range (e.g. 22nd -> 22nd pay cycle).
    const window = resolveDateWindow({ month, year, from, to });
    if (window.error) {
      return res.status(400).json({ message: window.error });
    }
    const days = window.days;

    // Get employees (Personalized for users without VIEW_ALL_ATTENDANCE permission)
    const canViewAll = req.user.role === "Admin" || req.user.permissions.includes("ALL") || req.user.permissions.includes("VIEW_ALL_ATTENDANCE");
    let employeeQuery = {};

    if (canViewAll) {
      employeeQuery.status = "Active";
    } else {
      if (!req.user.employeeId) {
        // Return graceful empty array instead of 403 to prevent frontend crashing
        return res.status(200).json([]);
      }

      // See getDailyAttendance's identical comments - a Manager was previously stuck
      // in the self-only branch and could never see their reports' monthly attendance;
      // a pure self-view was previously gated by Employee.status, hiding an employee's
      // own attendance whenever their profile status wasn't exactly "Active".
      const isManagerRole = req.user.role === "Manager" || req.user.permissions?.includes("APPROVE_MANAGER_REQUESTS");
      if (isManagerRole) {
        employeeQuery.status = "Active";
        const scope = [req.user._id, req.user.employeeId].filter(Boolean);
        const reports = await Employee.find({ designatedManager: { $in: scope } }).select("_id");
        employeeQuery._id = { $in: [req.user.employeeId, ...reports.map((r) => r._id)] };
      } else {
        employeeQuery._id = req.user.employeeId;
      }
    }

    const employees = await Employee.find(employeeQuery).sort({ code: 1 });
    const attendanceRecords = await Attendance.find({
      date: { $gte: window.start, $lte: window.end }
    }).populate("editedBy", "name"); // ✅ Populate Editor

    // Get Holidays + company-wide default week-off day
    const settingsForWeekOff = await SystemSettings.findOne().select("holidays defaultWorkingDayType defaultWeekOffDays");
    const holidaySet = holidaySetFromHolidays(settingsForWeekOff?.holidays || []);
    const defaultWorkingDaySettings = { workingDayType: settingsForWeekOff?.defaultWorkingDayType, weekOffDays: settingsForWeekOff?.defaultWeekOffDays };
    // ✅ NEW: Get Leave Map
    const leaveMap = await getApprovedLeavesMap(employees);

    // Map attendance by Employee -> Date
    const attendanceMap = {};
    attendanceRecords.forEach(rec => {
      if (!attendanceMap[rec.employee]) attendanceMap[rec.employee] = {};
      attendanceMap[rec.employee][rec.date] = rec;
    });

    const result = employees.map(emp => {
      const empAttendance = attendanceMap[emp._id] || {};
      const attendanceData = {};

      let present = 0, late = 0, absent = 0, leave = 0, incomplete = 0;

      // Two passes: first resolve each day's raw status, then (for a workingDayType
      // 2 employee) convert their first 2 no-record "Absent" days per period into
      // "Flex Off" before the final counts/output are built - the flex allowance
      // isn't a per-day fact (isWeekOff() never marks a day off for type 2), it can
      // only be decided by looking at the whole period in order.
      const dayList = days.map(day => {
        const record = empAttendance[day];
        const dateObj = new Date(day);
        const isWeekend = isWeekOff(dateObj, emp, defaultWorkingDaySettings);
        const isHoliday = holidaySet.has(day);

        let status;

        if (record) {
          // A leave row on a weekly off/holiday (older approvals) is not a leave day.
          status = (record.status === "On Leave" && (isWeekend || isHoliday))
            ? (isHoliday ? "Holiday" : "Weekend")
            : record.status;
        } else {
          // ✅ Updated Priority Logic — Holiday takes precedence over Weekend so a
          // company holiday that happens to land on someone's off-day still reads as
          // "Holiday" (more informative for audit/reporting) rather than being
          // silently absorbed into "Weekend".
          if (emp.status === "On Leave") {
            status = "On Leave";
          } else if (!isHoliday && !isWeekend && isLeave(emp._id, day, leaveMap)) { // approved leave (weekly offs/holidays are not leave days)
            status = "On Leave";
          } else if (isHoliday) {
            status = "Holiday";
          } else if (isWeekend) {
            status = "Weekend";
          } else {
            status = "Absent";
          }
        }

        return { day, record, status };
      });

      if (emp.workingDayType === 2) {
        applyMonthlyFlexQuota(dayList, 2, { absentStatus: "Absent", flexStatus: "Flex Off" });
      }

      dayList.forEach(({ day, record, status }) => {
        attendanceData[day] = {
          status,
          checkIn: record?.checkIn,
          checkOut: record?.checkOut,
          // ✅ New Fields
          isManuallyEdited: record?.isManuallyEdited,
          editedBy: record?.editedBy,
          editedAt: record?.editedAt,
          editReason: record?.editReason
        };

        if (status === "Present") present++;
        else if (status === "Late") late++;
        else if (status === "On Leave") {
          const duration = record?.leaveDuration || 1;
          leave += duration;
          // Note: The prompt requests half-day only. If someone takes a half-day, what is the other half?
          // For now, if leaveDuration is fractional, the other half isn't accounted for in Stats,
          // but the total `leave` will render correctly on the dashboard visually (e.g. 1.5).
        }
        else if (status === "Absent") absent++;
        else if (status === "Incomplete") incomplete++;
        // Weekends/Holidays/Flex Off don't count towards absent
      });

      return {
        _id: emp._id,
        name: emp.name,
        code: emp.code,
        department: emp.department,
        branch: emp.branch,
        shift: emp.shift || "Day Shift",
        stats: { present, late, absent, leave, incomplete },
        attendance: attendanceData
      };
    });

    res.json(result);

  } catch (error) {
    // console.error("Get monthly attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET employees whose attendance for a day is Incomplete (check-in without a check-out).
 * /api/attendance/incomplete?date=YYYY-MM-DD   (date defaults to UAE "today")
 *
 * Lists rows already flagged Incomplete plus - for today only - rows still Present/Late
 * with a check-in and no check-out (the day isn't over, so they aren't flagged yet but HR
 * may want to close them at end of shift). `shiftEnd` is what a mass "Present" will set
 * as the check-out; `canComplete` is false when that can't be done safely.
 */
export const getIncompleteAttendance = async (req, res) => {
  try {
    const today = getUaeTodayDateStr();
    const date = req.query.date || today;
    if (!DATE_STR_RE.test(date)) {
      return res.status(400).json({ message: "date must be YYYY-MM-DD" });
    }

    const statusFilter = date === today ? ["Incomplete", "Present", "Late"] : ["Incomplete"];
    const records = await Attendance.find({ date, status: { $in: statusFilter } })
      .populate("employee", "name code department branch shift status");

    const rulesCache = new Map();
    const getRules = async (shiftName) => {
      if (!rulesCache.has(shiftName)) rulesCache.set(shiftName, await getShiftRules(shiftName));
      return rulesCache.get(shiftName);
    };

    const rows = [];
    for (const rec of records) {
      const emp = rec.employee;
      if (!emp || emp.status !== "Active") continue;
      const isIncomplete = rec.status === "Incomplete";
      const lonePunchToday = !isIncomplete && rec.checkIn && !rec.checkOut;
      if (!isIncomplete && !lonePunchToday) continue;

      const shiftName = rec.shift || emp.shift || "Day Shift";
      const rules = await getRules(shiftName);
      let canComplete = true;
      let reason = "";
      if (!rec.checkIn) {
        canComplete = false;
        reason = "No check-in recorded";
      } else if (rules.unresolved) {
        canComplete = false;
        reason = `Shift "${shiftName}" is not configured in Masters`;
      }

      rows.push({
        attendanceId: rec._id,
        employeeId: emp._id,
        name: emp.name,
        code: emp.code,
        department: emp.department,
        branch: emp.branch,
        shift: shiftName,
        checkIn: rec.checkIn || "-",
        checkOut: rec.checkOut || "-",
        status: rec.status,
        shiftEnd: rules.unresolved ? null : rules.end,
        canComplete,
        reason
      });
    }

    rows.sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }));
    res.json({ date, count: rows.length, data: rows });
  } catch (error) {
    console.error("Get incomplete attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * POST mass-complete: mark selected Incomplete employees Present for a day, setting the
 * check-out to the END OF THEIR OWN SHIFT (e.g. 17:00) - they never badged out, so the
 * scheduled shift end is the agreed stand-in.
 * Body: { date, employeeIds: [], reason? }
 * Responds with a per-employee result so the UI can report what was skipped and why.
 */
export const massCompleteAttendance = async (req, res) => {
  try {
    const { date, employeeIds, reason } = req.body || {};
    const today = getUaeTodayDateStr();

    if (!date || !DATE_STR_RE.test(date)) {
      return res.status(400).json({ message: "date is required (YYYY-MM-DD)" });
    }
    if (date > today) {
      return res.status(400).json({ message: "Cannot complete attendance for a future date" });
    }
    if (!Array.isArray(employeeIds) || !employeeIds.length) {
      return res.status(400).json({ message: "Select at least one employee" });
    }
    if (employeeIds.length > 500) {
      return res.status(400).json({ message: "Too many employees in one request (max 500)" });
    }
    if (employeeIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ message: "Invalid employee id in selection" });
    }

    const editReason = (reason && String(reason).trim()) || "Mass update: incomplete attendance marked present (checkout set to shift end)";
    const results = [];
    const rulesCache = new Map();

    for (const employeeId of [...new Set(employeeIds.map(String))]) {
      const record = await Attendance.findOne({ employee: employeeId, date }).populate("employee", "name code shift");
      const label = record?.employee?.name || employeeId;

      if (!record) {
        results.push({ employeeId, name: label, success: false, message: "No attendance record for this date" });
        continue;
      }
      // Only rows this flow is meant for: Incomplete, or (today) a lone check-in still
      // Present/Late. Anything else (Absent, On Leave, complete rows) is left untouched.
      const isIncomplete = record.status === "Incomplete";
      const lonePunchToday = date === today && ["Present", "Late"].includes(record.status) && record.checkIn && !record.checkOut;
      if (!isIncomplete && !lonePunchToday) {
        results.push({ employeeId, name: label, success: false, message: `Not incomplete (status: ${record.status})` });
        continue;
      }
      if (!record.checkIn) {
        results.push({ employeeId, name: label, success: false, message: "No check-in recorded" });
        continue;
      }

      const shiftName = record.shift || record.employee?.shift || "Day Shift";
      if (!rulesCache.has(shiftName)) rulesCache.set(shiftName, await getShiftRules(shiftName));
      const rules = rulesCache.get(shiftName);
      if (rules.unresolved) {
        results.push({ employeeId, name: label, success: false, message: `Shift "${shiftName}" is not configured in Masters` });
        continue;
      }

      const lateTier = calculateLateTier(record.checkIn, rules);
      record.checkOut = rules.end;
      record.checkOutNextDay = isCheckOutNextDay(record.checkIn, rules.end);
      record.status = lateTier > 0 ? "Late" : "Present";
      record.lateTier = lateTier;
      record.workHours = calculateDuration(record.checkIn, rules.end);
      record.isManuallyEdited = true;
      record.editedBy = req.user._id;
      record.editedAt = new Date();
      record.editReason = editReason;
      await record.save();

      results.push({
        employeeId,
        name: label,
        success: true,
        status: record.status,
        checkOut: record.checkOut,
        message: `Marked ${record.status}, check-out ${record.checkOut}`
      });
    }

    const updated = results.filter((r) => r.success).length;
    res.json({
      success: true,
      message: `${updated} of ${results.length} employee(s) updated`,
      updated,
      skipped: results.length - updated,
      results
    });
  } catch (error) {
    console.error("Mass complete attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * BULK mark attendance for a date range (Manager / HR)
 * Body: { employeeId, fromDate, toDate, checkIn, checkOut, shift, status, reason, skipWeekends }
 */
export const markAttendanceBulk = async (req, res) => {
  try {
    const { employeeId, fromDate, toDate, checkIn, checkOut, shift, status, reason, skipWeekends } = req.body;

    if (!employeeId || !fromDate || !toDate) {
      return res.status(400).json({ message: "employeeId, fromDate and toDate are required" });
    }

    const start = new Date(fromDate);
    const end = new Date(toDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: "Invalid date format" });
    }

    if (end < start) {
      return res.status(400).json({ message: "toDate must be on or after fromDate" });
    }

    const rules = await getShiftRules(shift || "Day Shift");
    const results = [];

    // Was hardcoded Sat+Sun, inconsistent with every other weekend check in this
    // codebase (Sunday-only, or now this employee's own Working Day Type). Align it so
    // "skip weekends" means the same thing everywhere.
    const bulkEmployee = skipWeekends ? await Employee.findById(employeeId).select("workingDayType weekOffDays") : null;
    const bulkSettings = skipWeekends ? await SystemSettings.findOne().select("defaultWorkingDayType defaultWeekOffDays") : null;
    const bulkDefault = { workingDayType: bulkSettings?.defaultWorkingDayType, weekOffDays: bulkSettings?.defaultWeekOffDays };

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (skipWeekends && isWeekOff(d, bulkEmployee, bulkDefault)) continue;

      const dateStr = d.toISOString().split("T")[0];

      let resolvedStatus = status || "Absent";
      let lateTier = 0;

      if (!status) {
        if (checkIn) {
          // rules.unresolved means no Shift Master matched this employee's shift
          // name - the 09:00/09:15 default below is a guess, not their real
          // schedule, so never penalize them with "Late" against it.
          lateTier = rules.unresolved ? 0 : calculateLateTier(checkIn, rules);
          resolvedStatus = lateTier > 0 ? "Late" : "Present";
        }
      }

      const workHours = calculateDuration(checkIn, checkOut);

      const updateData = {
        employee: employeeId,
        date: dateStr,
        shift: shift || "Day Shift",
        checkIn: checkIn || null,
        checkOut: checkOut || null,
        checkOutNextDay: isCheckOutNextDay(checkIn, checkOut),
        status: resolvedStatus,
        lateTier,
        workHours
      };

      if (reason && req.user) {
        updateData.isManuallyEdited = true;
        updateData.editedBy = req.user._id;
        updateData.editedAt = new Date();
        updateData.editReason = reason;
      }

      const record = await Attendance.findOneAndUpdate(
        { employee: employeeId, date: dateStr },
        updateData,
        { upsert: true, new: true }
      );

      results.push(record);
    }

    res.status(201).json({
      success: true,
      message: `Attendance marked for ${results.length} day(s)`,
      count: results.length,
      data: results
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * CREATE attendance (mark manually)
 */
export const markAttendance = async (req, res) => {
  try {
    const { employeeId, date, checkIn, checkOut, shift, reason } = req.body;

    // Get Shift Rules
    const rules = await getShiftRules(shift || "Day Shift");

    // Determine Status
    let status = "Absent";
    let lateTier = 0;
    if (checkIn) {
      // rules.unresolved means no Shift Master matched this employee's shift name -
      // the 09:00/09:15 default is a guess, not their real schedule, so never
      // penalize them with "Late" against it.
      lateTier = rules.unresolved ? 0 : calculateLateTier(checkIn, rules);
      status = lateTier > 0 ? "Late" : "Present";
    }

    // Calculate Work Hours
    const workHours = calculateDuration(checkIn, checkOut);

    const updateData = {
      employee: employeeId,
      date,
      shift: shift || "Day Shift",
      checkIn: checkIn || null,
      checkOut: checkOut || null,
      checkOut: checkOut || null,
      checkOutNextDay: isCheckOutNextDay(checkIn, checkOut),
      status,
      lateTier,
      workHours
    };

    // ✅ Track Manual Creation/Edit if Reason provided
    if (reason && req.user) {
      updateData.isManuallyEdited = true;
      updateData.editedBy = req.user._id;
      updateData.editedAt = new Date();
      updateData.editReason = reason;
    }

    const attendance = await Attendance.findOneAndUpdate(
      { employee: employeeId, date },
      updateData,
      { upsert: true, new: true }
    );

    res.status(201).json(attendance);
  } catch (error) {
    // console.error("Mark attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Update single attendance record
 */
export const updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { checkIn, checkOut, shift, status, reason } = req.body;

    // ✅ Enforce Mandatory Reason
    if (!reason || reason.trim() === "") {
      return res.status(400).json({ message: "Reason is required for manual edits." });
    }

    const workHours = calculateDuration(checkIn, checkOut);

    const updated = await Attendance.findByIdAndUpdate(
      id,
      {
        shift,
        checkIn,
        checkOut,
        checkOutNextDay: isCheckOutNextDay(checkIn, checkOut),
        status,
        workHours,
        // ✅ Track Edit
        isManuallyEdited: true,
        editedBy: req.user._id,
        editedAt: new Date(),
        editReason: reason
      },
      { new: true }
    );

    res.json(updated);
  } catch (error) {
    // console.error("Update attendance error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * GET Attendance Stats for an Employee
 */
export const getEmployeeAttendanceStats = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await Employee.findById(employeeId);
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    // Profile tab shows the CURRENT calendar year only (1 Jan, or the join date if later) - counting
    // from the join date piled up years of implicit absences (e.g. 1,787 absent days).
    const startDate = new Date(employee.joinDate || employee.createdAt || new Date());
    startDate.setHours(0, 0, 0, 0);
    const yearStart = new Date(new Date().getFullYear(), 0, 1);
    if (startDate < yearStart) startDate.setTime(yearStart.getTime());

    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // Fetch ALL records for the employee
    const fromStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, "0")}-${String(startDate.getDate()).padStart(2, "0")}`;
    const records = await Attendance.find({ employee: employeeId, date: { $gte: fromStr } });

    const holidaySet = await getHolidaysSet();
    const statsSettings = await SystemSettings.findOne().select("defaultWorkingDayType defaultWeekOffDays");
    const statsDefault = { workingDayType: statsSettings?.defaultWorkingDayType, weekOffDays: statsSettings?.defaultWeekOffDays };
    // ✅ NEW: Get Leave Map for this employee
    const leaveMap = await getApprovedLeavesMap([employee]);

    const recordMap = {};
    records.forEach(r => recordMap[r.date] = r);

    let present = 0, absent = 0, leave = 0, late = 0;

    // Iterate from Start Date to Today
    let currentDate = new Date(startDate);
    // Working Day Type 2's flex allowance resets each calendar month - this loop
    // spans the employee's whole tenure (not a single pay period), so track the
    // remaining quota per month as we go rather than using applyMonthlyFlexQuota
    // (which expects one period's day list, not a multi-year running total).
    let flexMonthKey = null;
    let flexRemaining = 0;

    while (currentDate <= today) {
      const year = currentDate.getFullYear();
      const month = String(currentDate.getMonth() + 1).padStart(2, "0");
      const day = String(currentDate.getDate()).padStart(2, "0");
      const dateStr = `${year}-${month}-${day}`;
      const monthKey = `${year}-${month}`;
      if (employee.workingDayType === 2 && monthKey !== flexMonthKey) {
        flexMonthKey = monthKey;
        flexRemaining = 2;
      }

      const isEmployeeWeekOff = isWeekOff(currentDate, employee, statsDefault);
      const isHoliday = holidaySet.has(dateStr);
      const record = recordMap[dateStr];

      if (record) {
        if (record.status === "Present") present++;
        else if (record.status === "Late") late++;
        else if (record.status === "On Leave") { if (!isEmployeeWeekOff && !isHoliday) leave++; }
        else if (record.status === "Absent") absent++;
      } else {
        // No record -> Implicit Status
        // Only count implicit absent if typically a working day (not this employee's
        // week-off, not Holiday)
        // ✅ Check for Leave
        if (!isEmployeeWeekOff && !isHoliday && isLeave(employee._id, dateStr, leaveMap)) {
          leave++;
        } else if (employee.workingDayType === 2 && flexRemaining > 0) {
          flexRemaining -= 1; // this month's flex allowance absorbs it, not counted as absent
        } else if (!isEmployeeWeekOff && !isHoliday) {
          absent++;
        }
      }

      // Next Day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    res.json({
      present,
      absent,
      leave,
      late,
      total: present + absent + leave + late,
      year: new Date().getFullYear()
    });

  } catch (error) {
    // console.error("Get attendance stats error:", error);
    res.status(500).json({ message: "Server error" });
  }
};


/**
 * GET Employee Attendance History (Single Employee, Monthly)
 */
export const getEmployeeAttendanceHistory = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { month, year } = req.query; // Optional, default to current

    const now = new Date();
    const targetMonth = month ? parseInt(month) : now.getMonth() + 1;
    const targetYear = year ? parseInt(year) : now.getFullYear();

    const regex = new RegExp(`^${targetYear}-${String(targetMonth).padStart(2, "0")}`);

    const employee = await Employee.findById(employeeId);
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    const attendanceRecords = await Attendance.find({
      employee: employeeId,
      date: { $regex: regex }
    });

    const holidaySet = await getHolidaysSet();
    const historySettings = await SystemSettings.findOne().select("defaultWorkingDayType defaultWeekOffDays");
    const historyDefault = { workingDayType: historySettings?.defaultWorkingDayType, weekOffDays: historySettings?.defaultWeekOffDays };
    // ✅ NEW: Leave Map
    const leaveMap = await getApprovedLeavesMap([employee]);

    const attendanceMap = {};
    attendanceRecords.forEach(rec => attendanceMap[rec.date] = rec);

    const daysInMonth = new Date(targetYear, targetMonth, 0).getDate();
    const history = [];

    // Determine cutoff for "Future" (end of today)
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    const dayList = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dateObj = new Date(dateStr);

      const isEmployeeWeekOff = isWeekOff(dateObj, employee, historyDefault);
      const isHoliday = holidaySet.has(dateStr);
      const record = attendanceMap[dateStr];

      let status = "Absent";

      if (record) {
        status = (record.status === "On Leave" && (isEmployeeWeekOff || isHoliday))
          ? (isHoliday ? "Holiday" : "Weekend")
          : record.status;
      } else {
        // Holiday takes precedence over Weekend (see getMonthlyAttendance for why).
        if (dateObj > today) status = "-"; // Future
        else if (employee.status === "On Leave") status = "On Leave";
        else if (!isHoliday && !isEmployeeWeekOff && isLeave(employee._id, dateStr, leaveMap)) status = "On Leave"; // ✅ Check Approved Leaves
        else if (isHoliday) status = "Holiday";
        else if (isEmployeeWeekOff) status = "Weekend";
        else status = "Absent";
      }

      dayList.push({ dateStr, record, status });
    }

    // Working Day Type 2's flex allowance isn't a per-day fact (see getMonthlyAttendance)
    // - convert the first 2 no-record "Absent" days this period into "Flex Off" now
    // that the whole month's statuses are resolved in order.
    if (employee.workingDayType === 2) {
      applyMonthlyFlexQuota(dayList, 2, { absentStatus: "Absent", flexStatus: "Flex Off" });
    }

    dayList.forEach(({ dateStr, record, status }) => {
      history.push({
        date: dateStr,
        status,
        checkIn: record?.checkIn || "-",
        checkOut: record?.checkOut || "-",
        workHours: record?.workHours || "-"
      });
    });

    res.json(history);
  } catch (error) {
    // console.error("Get History Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * EXPORT Attendance to Excel
 */
export const exportAttendance = async (req, res) => {
  try {
    const { view, date, month, year, from, to, department, shift, search } = req.query;

    // 1. Fetch Employees (with Filters)
    let matchStage = { status: "Active" };
    if (department) matchStage.department = department;

    // Note: Filtering by 'shift' in Employee model refers to 'Default Shift'. 
    // Attendance record might have a different shift. 
    // For simplicity, we'll filter by Employee Default Shift first, or post-process.
    // Given the frontend behaviour, let's filter after mapping if possible, or filter by default shift here.
    // The frontend filters by the "Shift" displayed in the table, which comes from the record or default.
    // Let's filter post-fetching to align exactly with frontend behavior.

    // Filter by Search (Name, Code)
    if (search) {
      matchStage.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } }
      ];
    }

    const employees = await Employee.find(matchStage).sort({ code: 1 });
    let finalRows = [];
    let headers = [];
    let cols = [];

    const exportWindow = view === "month" ? resolveDateWindow({ month, year, from, to }) : null;
    if (exportWindow?.error && (from || to || (month && year))) {
      return res.status(400).json({ message: exportWindow.error });
    }

    if (view === "month" && exportWindow && !exportWindow.error) {
      // --- MONTHLY EXPORT (calendar month, or from/to range) ---
      const attendanceRecords = await Attendance.find({ date: { $gte: exportWindow.start, $lte: exportWindow.end } });
      const holidaySet = await getHolidaysSet();
      const exportSettings = await SystemSettings.findOne().select("defaultWorkingDayType defaultWeekOffDays");
      const exportDefault = { workingDayType: exportSettings?.defaultWorkingDayType, weekOffDays: exportSettings?.defaultWeekOffDays };
      // ✅ NEW: Leave Map
      const leaveMap = await getApprovedLeavesMap(employees);

      // Attendance Map
      const attendanceMap = {};
      attendanceRecords.forEach(rec => {
        if (!attendanceMap[rec.employee]) attendanceMap[rec.employee] = {};
        attendanceMap[rec.employee][rec.date] = rec;
      });

      const dateKeys = exportWindow.days;
      // Column headers: plain day numbers inside one calendar month; "DD-MMM" once the
      // range crosses months (22..31 then 01..21 would otherwise repeat day numbers and
      // collapse into duplicate keys).
      const crossesMonths = dateKeys[0].slice(0, 7) !== dateKeys[dateKeys.length - 1].slice(0, 7);
      const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const dayLabel = (dateKey) => crossesMonths
        ? `${dateKey.slice(8, 10)}-${MONTH_ABBR[parseInt(dateKey.slice(5, 7), 10) - 1]}`
        : String(parseInt(dateKey.slice(8, 10), 10));
      const days = dateKeys;

      // Build Matrix
      finalRows = employees.map(emp => {
        const row = {
          "Employee ID": displayEmployeeCode(emp),
          "Name": emp.name,
          "Department": emp.department,
          "Branch": emp.branch || "-",
          "Shift": emp.shift || "Day Shift"
        };

        const empAttendance = attendanceMap[emp._id] || {};
        let present = 0, late = 0, absent = 0, leave = 0, incomplete = 0;

        const dayList = days.map(dateKey => {
          const d = dateKey;
          const record = empAttendance[dateKey];
          const dateObj = new Date(dateKey);
          const isEmployeeWeekOff = isWeekOff(dateObj, emp, exportDefault);
          const isHoliday = holidaySet.has(dateKey);

          let status = "";

          if (record) {
            status = (record.status === "On Leave" && (isEmployeeWeekOff || isHoliday))
              ? (isHoliday ? "Holiday" : "Weekend")
              : record.status;
          } else {
            // Holiday takes precedence over Weekend (see getMonthlyAttendance for why).
            if (emp.status === "On Leave") status = "On Leave";
            else if (!isHoliday && !isEmployeeWeekOff && isLeave(emp._id, dateKey, leaveMap)) status = "On Leave"; // ✅ Checked
            else if (isHoliday) status = "Holiday";
            else if (isEmployeeWeekOff) status = "Weekend";
            else status = "Absent";
          }

          return { d, record, status };
        });

        if (emp.workingDayType === 2) {
          applyMonthlyFlexQuota(dayList, 2, { absentStatus: "Absent", flexStatus: "Flex Off" });
        }

        dayList.forEach(({ d, record, status }) => {
          const cellValue = status === "Present" ? "P" :
            status === "Late" ? "L" :
              status === "Absent" ? "A" :
              status === "Incomplete" ? "I" :
                status === "On Leave" ? "OL" :
                  status === "Holiday" ? "H" :
                    status === "Weekend" ? "W" :
                      status === "Flex Off" ? "F" : status;

          row[dayLabel(d)] = cellValue;

          // Stats
          if (status === "Present") present++;
          else if (status === "Late") late++;
          else if (status === "On Leave") {
            const duration = record?.leaveDuration || 1;
            leave += duration;
          }
          else if (status === "Absent") absent++;
          else if (status === "Incomplete") incomplete++;
        });

        row["Present"] = present;
        row["Late"] = late;
        row["Absent"] = absent;
        row["Incomplete"] = incomplete;
        row["Leave"] = leave;

        // Attendance % (client formula): Present total = Present + Late, Absent total = Absent +
        // Incomplete, Total Days = the two together. Leave, weekly offs, holidays and flex offs
        // are not counted. Stored as a fraction (0.5) and shown as 50.00% via the cell format below.
        const presentTotal = present + late;
        const absentTotal = absent + incomplete;
        const totalDays = presentTotal + absentTotal;
        row["Total Days"] = totalDays;
        row["Present Total"] = presentTotal;
        row["Absent Total"] = absentTotal;
        row["Attendance %"] = totalDays > 0 ? Math.round((presentTotal / totalDays) * 10000) / 10000 : 0;

        // Determine if row matches Shift Filter (if applied)
        // Using Default Shift
        if (shift && (emp.shift || "Day Shift") !== shift) return null;

        return row;
      }).filter(r => r !== null);

      headers = ["Employee ID", "Name", "Department", "Branch", "Shift", "Present", "Late", "Absent", "Incomplete", "Leave", "Total Days", "Present Total", "Absent Total", "Attendance %", ...days.map(dayLabel)];

    } else {
      // --- DAILY EXPORT ---
      // Defaults to today if no date? Controller should require date
      const targetDate = date || new Date().toISOString().split('T')[0];

      const attendanceRecords = await Attendance.find({ date: targetDate }).populate("employee");
      const onLeaveSet = await getApprovedLeaves(targetDate, employees);

      const attendanceMap = {};
      attendanceRecords.forEach((rec) => {
        if (rec.employee) attendanceMap[rec.employee._id.toString()] = rec;
      });

      finalRows = employees.map(emp => {
        const record = attendanceMap[emp._id.toString()];
        const isProfileOnLeave = emp.status === "On Leave";
        const isRequestOnLeave = onLeaveSet.has(emp._id.toString());

        const effectiveStatus = record?.status || (isProfileOnLeave || isRequestOnLeave ? "On Leave" : "Absent");
        const effectiveShift = record?.shift || emp.shift || "Day Shift";

        // Filter Check
        if (shift && effectiveShift !== shift) return null;

        return {
          "Employee ID": displayEmployeeCode(emp),
          "Name": emp.name,
          "Department": emp.department,
          "Branch": emp.branch || "-",
          "Shift": effectiveShift,
          "Check In": record?.checkIn || "-",
          "Check Out": record?.checkOut || "-",
          "Work Hours": record?.workHours || "-",
          "Status": effectiveStatus
        };
      }).filter(r => r !== null);
    }

    // Generate Excel
    const worksheet = XLSX.utils.json_to_sheet(finalRows);

    // "Attendance %" holds a fraction - show it as a percentage with 2 decimals in Excel.
    if (finalRows.length) {
      const pctCol = Object.keys(finalRows[0]).indexOf("Attendance %");
      if (pctCol >= 0) {
        for (let r = 1; r <= finalRows.length; r++) {
          const cell = worksheet[XLSX.utils.encode_cell({ r, c: pctCol })];
          if (cell && cell.t === "n") cell.z = "0.00%";
        }
      }
    }

    // Formatting cols
    const colWidths = [
      { wch: 12 }, // ID 
      { wch: 25 }, // Name
      { wch: 20 }, // Dept
      { wch: 18 }, // Branch
      { wch: 15 }, // Shift
      { wch: 10 }, // Stats/CheckIn
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
    ];
    // The Total Days / Present Total / Absent Total / Attendance % columns come after the day
    // columns in the monthly export, so size them by header name instead of by position.
    if (finalRows.length) {
      const wideCols = new Set(["Total Days", "Present Total", "Absent Total", "Attendance %"]);
      Object.keys(finalRows[0]).forEach((key, i) => {
        if (wideCols.has(key)) colWidths[i] = { wch: 14 };
      });
    }
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

    const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });

    const cleanupName = (view === "month" && exportWindow && !exportWindow.error)
      ? (exportWindow.isRange ? `Attendance_${exportWindow.start}_to_${exportWindow.end}` : `Attendance_${month}-${year}`)
      : `Attendance_${date}`;

    res.setHeader("Content-Disposition", `attachment; filename="${cleanupName}.xlsx"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buffer);

  } catch (error) {
    // console.error("Export Attendance Error:", error);
    res.status(500).json({ message: "Export failed" });
  }
};
