// import Request from "../models/requestModel.js";
// import Employee from "../models/employeeModel.js";
// import Attendance from "../models/attendanceModel.js";
// import User from "../models/userModel.js";
// import { sendEmail } from "../utils/sendEmail.js";
// import upload from "../config/multer.js";
// import path from "path";

// const markLeaveAttendance = async (userId, fromDate, toDate) => {
//   const user = await User.findById(userId);
//   if (!user) throw new Error("User not found");

//   const employee = await Employee.findOne({ email: user.email });
//   if (!employee) {
//     throw new Error("Employee not found for leave request");
//   }

//   const start = new Date(fromDate);
//   const end = new Date(toDate);

//   for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
//     const dateStr = d.toISOString().split("T")[0];

//     await Attendance.findOneAndUpdate(
//       { employee: employee._id, date: dateStr },
//       {
//         employee: employee._id,
//         date: dateStr,
//         status: "On Leave",
//         checkIn: null,
//         checkOut: null,
//         workHours: null,
//         shift: "Day Shift"
//       },
//       { upsert: true, new: true }
//     );
//   }
// };

// // Generate next request ID (REQ001, REQ002, etc.)
// const generateRequestId = async () => {
//   const lastRequest = await Request.findOne().sort({ requestId: -1 });

//   if (!lastRequest || !lastRequest.requestId) {
//     return "REQ001";
//   }

//   const lastNumber = parseInt(lastRequest.requestId.replace("REQ", ""));
//   const nextNumber = lastNumber + 1;
//   return `REQ${nextNumber.toString().padStart(3, "0")}`;
// };

// // ✅ UPDATED: Get request type label for emails
// const getRequestTypeLabel = (request) => {
//   if (request.requestType === "SALARY") {
//     return request.subType === "loan" ? "Loan Application" : "Salary Advance";
//   }
//   return request.requestType;
// };

// // ✅ UPDATED: Email helper functions with dynamic subject lines
// const sendSalaryAdvanceSubmissionEmail = async (request, employeeUser) => {
//   try {
//     if (!process.env.SMTP_EMAIL || !process.env.SMTP_APP_PASSWORD) {
//       console.error("❌ Email configuration missing");
//       return;
//     }

//     const hrAdmins = await User.find({ role: { $in: ["HR Admin", "Admin"] } });
//     const financeTeam = await User.find({ role: "Finance" });

//     const toEmails = [
//       ...hrAdmins.map(admin => admin.email),
//       ...financeTeam.map(finance => finance.email)
//     ].filter(email => email);

//     if (toEmails.length === 0) {
//       console.warn("⚠️ No HR/Finance users found, using SMTP email as fallback");
//       toEmails.push(process.env.SMTP_EMAIL);
//     }

//     let ccEmails = [];
//     if (employeeUser.employeeId) {
//       const employee = await Employee.findById(employeeUser.employeeId);
//       if (employee?.reportingManager) {
//         const manager = await User.findById(employee.reportingManager);
//         if (manager?.email) ccEmails.push(manager.email);
//       }
//     }

//     // ✅ Dynamic subject based on subType
//     const requestLabel = request.subType === "loan" ? "Loan Request" : "Salary Advance Request";
//     const subject = `${requestLabel} Submitted – ${employeeUser.name}`;

//     const html = `
//       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
//         <h2 style="color: #333;">${requestLabel} Submitted</h2>
//         <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px;">
//           <p><strong>Employee Name:</strong> ${employeeUser.name}</p>
//           <p><strong>Request ID:</strong> ${request.requestId}</p>
//           <p><strong>Request Type:</strong> ${requestLabel}</p>
//           <p><strong>Requested Amount:</strong> AED ${request.details.amount || 'N/A'}</p>
//           <p><strong>Repayment Period:</strong> ${request.details.repaymentPeriod || 'N/A'}</p>
//           <p><strong>Reason:</strong> ${request.details.reason || 'N/A'}</p>
//           <p><strong>Submitted Date:</strong> ${new Date(request.submittedAt).toLocaleDateString()}</p>
//         </div>
//         <p style="margin-top: 20px; color: #666;">Please review this request in the HRMS system.</p>
//       </div>
//     `;

//     const emailOptions = { to: toEmails.join(', '), subject, html };
//     if (ccEmails.length > 0) emailOptions.cc = ccEmails.join(', ');

//     await sendEmail(emailOptions);
//     console.log(`✅ ${requestLabel} submission email sent successfully`);
//   } catch (error) {
//     console.error("❌ Failed to send submission email:", error);
//   }
// };

// const sendSalaryAdvanceApprovalEmail = async (request, employeeUser) => {
//   try {
//     if (!employeeUser.email) {
//       console.error("❌ Employee email not found");
//       return;
//     }

//     // ✅ Dynamic subject based on subType
//     const requestLabel = request.subType === "loan" ? "Loan Request" : "Salary Advance Request";
//     const subject = `${requestLabel} Approved`;

//     const html = `
//       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
//         <h2 style="color: #28a745;">${requestLabel} Approved</h2>
//         <div style="background-color: #d4edda; padding: 20px; border-radius: 5px;">
//           <p><strong>Dear ${employeeUser.name},</strong></p>
//           <p>Your ${requestLabel.toLowerCase()} has been approved.</p>
//           <p><strong>Request ID:</strong> ${request.requestId}</p>
//           <p><strong>Approved Amount:</strong> AED ${request.details.amount || 'N/A'}</p>
//           <p><strong>Repayment Period:</strong> ${request.details.repaymentPeriod || 'N/A'}</p>
//           <p><strong>Effective Date:</strong> ${new Date(request.approvedAt).toLocaleDateString()}</p>
//         </div>
//         <p style="margin-top: 20px; color: #666;">The amount will be processed according to the company's payroll schedule.</p>
//       </div>
//     `;

//     await sendEmail({ to: employeeUser.email, subject, html });
//     console.log(`✅ ${requestLabel} approval email sent successfully`);
//   } catch (error) {
//     console.error("❌ Failed to send approval email:", error);
//   }
// };

// const sendSalaryAdvanceRejectionEmail = async (request, employeeUser) => {
//   try {
//     if (!employeeUser.email) {
//       console.error("❌ Employee email not found");
//       return;
//     }

//     // ✅ Dynamic subject based on subType
//     const requestLabel = request.subType === "loan" ? "Loan Request" : "Salary Advance Request";
//     const subject = `${requestLabel} Rejected`;

//     const html = `
//       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
//         <h2 style="color: #dc3545;">${requestLabel} Rejected</h2>
//         <div style="background-color: #f8d7da; padding: 20px; border-radius: 5px;">
//           <p><strong>Dear ${employeeUser.name},</strong></p>
//           <p>Your ${requestLabel.toLowerCase()} has been rejected.</p>
//           <p><strong>Request ID:</strong> ${request.requestId}</p>
//           <p><strong>Rejection Reason:</strong> ${request.rejectionReason || 'No reason provided'}</p>
//         </div>
//         <p style="margin-top: 20px; color: #666;">If you have any questions, please contact HR or Finance department.</p>
//       </div>
//     `;

//     await sendEmail({ to: employeeUser.email, subject, html });
//     console.log(`✅ ${requestLabel} rejection email sent successfully`);
//   } catch (error) {
//     console.error("❌ Failed to send rejection email:", error);
//   }
// };

// // ✅ UPDATED: Create a new request with subType support
// export const createRequest = async (req, res) => {
//   try {
//     const { requestType, subType, details } = req.body;
//     const userId = req.user.id;

//     if (!requestType || !details) {
//       return res.status(400).json({
//         success: false,
//         message: "Request type and details are required"
//       });
//     }

//     if (!["LEAVE", "SALARY", "DOCUMENT"].includes(requestType)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid request type"
//       });
//     }

//     // ✅ Validate subType for SALARY requests
//     if (requestType === "SALARY" && subType && !["salary_advance", "loan"].includes(subType)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid sub type for salary request"
//       });
//     }

//     const requestId = await generateRequestId();

//     const request = await Request.create({
//       userId,
//       requestId,
//       requestType,
//       subType: requestType === "SALARY" ? subType : null, // Only set subType for SALARY requests
//       details,
//       status: "PENDING",
//       submittedAt: new Date()
//     });

//     // Send email notification for Salary Advance/Loan requests
//     if (requestType === "SALARY") {
//       const employeeUser = await User.findById(userId);
//       if (employeeUser) {
//         await sendSalaryAdvanceSubmissionEmail(request, employeeUser);
//       }
//     }

//     return res.status(201).json({
//       success: true,
//       message: "Request submitted successfully",
//       data: request
//     });
//   } catch (error) {
//     console.error("Create request error:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to submit request"
//     });
//   }
// };

// // Get all requests for the current user
// export const getMyRequests = async (req, res) => {
//   try {
//     const userId = req.user.id;

//     const requests = await Request.find({ userId })
//       .populate("approvedBy", "name role")
//       .populate("withdrawnBy", "name")
//       .sort({ submittedAt: -1 })
//       .select("-__v");

//     return res.status(200).json({
//       success: true,
//       message: "Requests fetched successfully",
//       data: requests
//     });
//   } catch (error) {
//     console.error("Get my requests error:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to fetch requests"
//     });
//   }
// };

// // Withdraw a request (only for PENDING requests)
// export const withdrawRequest = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const userId = req.user.id;

//     const request = await Request.findOne({ _id: id, userId });

//     if (!request) {
//       return res.status(404).json({
//         success: false,
//         message: "Request not found"
//       });
//     }

//     if (request.status !== "PENDING") {
//       return res.status(400).json({
//         success: false,
//         message: "Only pending requests can be withdrawn"
//       });
//     }

//     request.status = "WITHDRAWN";
//     request.withdrawnBy = userId;
//     request.withdrawnAt = new Date();
//     await request.save();

//     const populatedRequest = await Request.findById(request._id)
//       .populate("userId", "name")
//       .populate("withdrawnBy", "name");

//     return res.status(200).json({
//       success: true,
//       message: "Request withdrawn successfully",
//       data: populatedRequest
//     });
//   } catch (error) {
//     console.error("Withdraw request error:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to withdraw request"
//     });
//   }
// };

// // Fetch ALL requests for admin
// export const getPendingRequestsForAdmin = async (req, res) => {
//   try {
//     const requests = await Request.find({})
//       .populate("userId", "name")
//       .populate("withdrawnBy", "name")
//       .populate("approvedBy", "name role")
//       .sort({ submittedAt: -1 });

//     res.status(200).json({
//       success: true,
//       data: requests
//     });
//   } catch (error) {
//     console.error("Admin pending requests error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Failed to fetch pending requests"
//     });
//   }
// };

// // Update request status (Approve/Reject)
// export const updateRequestStatus = async (req, res) => {
//   try {
//     const { requestId } = req.params;
//     const { action, rejectionReason } = req.body;

//     const request = await Request.findById(requestId);
//     if (!request) {
//       return res.status(404).json({ success: false, message: "Request not found" });
//     }

//     let newStatus = "REJECTED";

//     if (action === "APPROVE") {
//       if (request.requestType === "DOCUMENT") {
//         newStatus = "COMPLETED";
//       } else {
//         newStatus = "APPROVED";
//       }
//     }

//     request.status = newStatus;
//     request.approvedBy = req.user.id;
//     request.approvedAt = new Date();

//     if (action === "REJECT" && rejectionReason) {
//       request.rejectionReason = rejectionReason;
//     }

//     if (request.requestType === "LEAVE" && action === "APPROVE") {
//       const { fromDate, toDate } = request.details;
//       if (fromDate && toDate) {
//         await markLeaveAttendance(request.userId, fromDate, toDate);
//       }
//     }

//     await request.save();

//     // Send email notifications for Salary Advance/Loan requests
//     if (request.requestType === "SALARY") {
//       const employeeUser = await User.findById(request.userId);
//       if (employeeUser) {
//         if (action === "APPROVE") {
//           await sendSalaryAdvanceApprovalEmail(request, employeeUser);
//         } else if (action === "REJECT") {
//           await sendSalaryAdvanceRejectionEmail(request, employeeUser);
//         }
//       }
//     }

//     const populatedRequest = await Request.findById(request._id)
//       .populate("approvedBy", "name role");

//     res.json({
//       success: true,
//       message: `Request ${newStatus.toLowerCase()} successfully`,
//       data: populatedRequest
//     });
//   } catch (err) {
//     console.error("❌ Update request error:", err);
//     res.status(500).json({ success: false, message: "Server error" });
//   }
// };








import Request from "../models/requestModel.js";
import Employee from "../models/employeeModel.js";
import Attendance from "../models/attendanceModel.js";
import User from "../models/userModel.js";
import Master from "../models/masterModel.js";
import { sendEmail } from "../utils/sendEmail.js";
import { createNotification } from "./notificationController.js";
import path from "path";
import fs from "fs";
import mongoose from "mongoose";
import { deleteStoredFile, getSignedFileUrl, s3ObjectExists, storeUploadedFile } from "../utils/storage.js";
import { logActivity } from "../utils/activityLogger.js";
import LeaveWallet from "../models/leaveWalletModel.js";
import leaveWalletService from "../services/leaveWalletService.js";
import { isManagerOfEmployee, isFinanceManagerOfEmployee } from "../utils/managerScopeUtils.js";
import { escapeRegex } from "../utils/stringUtils.js";
import { isEmployeeOnProbation, isLeaveTypeAllowedInProbation } from "../utils/probationUtils.js";
import { getLeaveCalendarContext, countLeaveDays, leaveDatesForCount, listLeaveDates } from "../utils/attendanceUtils.js";
import { round2 } from "../utils/roundUtils.js";

const safeJsonParse = (value, fallback = {}) => {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const normalizeTypeName = (value = "") => String(value).trim().toLowerCase();

const isSickLeave = (details = {}) => normalizeTypeName(details.leaveType).includes("sick");

const getLeaveDays = (details = {}) => {
  if (details.isHalfDay) return 0.5;
  const fromDate = new Date(details.fromDate);
  const toDate = new Date(details.toDate || details.fromDate);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return 0;
  }
  if (toDate < fromDate) {
    return 0;
  }
  const diffDays = Math.floor((toDate - fromDate) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diffDays);
};

// Mirrors markLeaveAttendance's own date iteration (new Date(string) + setDate +
// toISOString().split) so an approved-days override stays internally consistent
// with how attendance rows actually get marked for the resulting range.
const addDaysToYMD = (ymd, days) => {
  const d = new Date(ymd);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

// --- Leave Summary period helpers -------------------------------------------------
// Leave dates are stored as "YYYY-MM-DD" strings (older rows may hold a Date).
const toLeaveYMD = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

const ymdToUTC = (ymd) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

// Inclusive calendar-day count between two YYYY-MM-DD strings.
const inclusiveCalendarDays = (fromYMD, toYMD) =>
  Math.round((ymdToUTC(toYMD) - ymdToUTC(fromYMD)) / 86400000) + 1;

// Year (and optional month 1-12) -> { start, end } as YYYY-MM-DD, or null for "no filter".
const getLeavePeriod = (year, month) => {
  const y = parseInt(year, 10);
  if (!y) return null;
  const m = month ? parseInt(month, 10) : null;
  if (m && m >= 1 && m <= 12) {
    const mm = String(m).padStart(2, "0");
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, "0")}` };
  }
  return { start: `${y}-01-01`, end: `${y}-12-31` };
};

// Days of one leave that fall inside the period, or null when the leave is outside it.
// Fully inside -> the request's own numberOfDays (keeps half days and HR's approved-days
// override). Partly inside -> calendar days of the overlap, capped at numberOfDays.
const getLeaveDaysInPeriod = (details, period) => {
  const fullDays = round2(parseFloat(details.numberOfDays || 1));
  if (!period) return fullDays;

  const from = toLeaveYMD(details.fromDate || details.startDate);
  if (!from) return null;
  const to = toLeaveYMD(details.toDate || details.endDate) || from;

  const overlapStart = from > period.start ? from : period.start;
  const overlapEnd = to < period.end ? to : period.end;
  if (overlapStart > overlapEnd) return null;

  if (from >= period.start && to <= period.end) return fullDays;
  return round2(Math.min(fullDays, inclusiveCalendarDays(overlapStart, overlapEnd)));
};

// Every calendar year a leave touches.
const getLeaveYears = (details) => {
  const from = toLeaveYMD(details.fromDate || details.startDate);
  if (!from) return [];
  const to = toLeaveYMD(details.toDate || details.endDate) || from;
  const years = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) years.push(y);
  return years;
};

const parsePayrollCycle = (month, year) => {
  const parsedMonth = Number(month);
  const parsedYear = Number(year);

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    return null;
  }

  if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 9999) {
    return null;
  }

  return { month: parsedMonth, year: parsedYear };
};

const getNextPayrollCycle = (baseDate = new Date()) => {
  const next = new Date(baseDate);
  next.setMonth(next.getMonth() + 1, 1);
  return {
    month: next.getMonth() + 1,
    year: next.getFullYear()
  };
};

const getScheduleOverrides = (details = {}) =>
  Array.isArray(details.repaymentScheduleOverrides) ? details.repaymentScheduleOverrides : [];

// HR-stage (final) approval of any request - leave, loan, salary advance, document - belongs to
// Admin and HR roles only. APPROVE_REQUESTS deliberately does NOT count: a Finance Manager role
// commonly carries it, which made Finance see (and be able to approve/revoke) every request's
// HR stage and the whole company's request history instead of finishing at its own stage.
const isHrApprover = (user = {}) =>
  user.role === "Admin"
  || /^HR/i.test(user.role || "")
  || Boolean(user.permissions?.includes("ALL"));

const isStrictHrApprover = isHrApprover;
const isHrApproverForRequest = (user = {}) => isHrApprover(user);

// Resolves `request`'s employee doc fresh - a live lookup, not the possibly-
// stale designatedManager/designatedFinanceManager value stored on the request
// itself at submission time. Mirrors createRequest's own User->Employee
// resolution (Request has no direct `employee` ref, only `userId`).
const getCurrentEmployeeForRequest = async (request) => {
  if (!request.userId) return null;
  const requestUser = await User.findById(request.userId).select("employeeId email");
  if (requestUser?.employeeId) return Employee.findById(requestUser.employeeId).select("designatedManager designatedFinanceManager");
  if (!requestUser?.email) return null;
  return Employee.findOne({ email: { $regex: new RegExp(`^${escapeRegex(requestUser.email)}$`, "i") } }).select("designatedManager designatedFinanceManager");
};

const isFinanceApprover = async (user = {}, request = {}) => {
  const financeManagerId = request.designatedFinanceManager?.toString();
  let isAssignedFinanceManager = financeManagerId && (
    financeManagerId === user._id?.toString()
    || financeManagerId === user.id?.toString()
    || (user.employeeId && financeManagerId === user.employeeId.toString())
  );

  // Stale-snapshot fallback: the designated finance manager can be reassigned
  // after the request was submitted, leaving the request's own snapshot stale.
  if (!isAssignedFinanceManager) {
    const employee = await getCurrentEmployeeForRequest(request);
    isAssignedFinanceManager = isFinanceManagerOfEmployee(user, employee);
  }

  return Boolean(
    isAssignedFinanceManager
    && (
      user.role === "Finance Manager"
      || /^Finance/i.test(user.role || "")
      || user.permissions?.includes("APPROVE_FINANCE_REQUESTS")
      || user.permissions?.includes("ALL")
    )
  );
};

const isManagerApprover = async (user = {}, request = {}) => {
  const managerId = request.designatedManager?.toString();
  let isAssignedManager = managerId && (
    managerId === user._id?.toString()
    || managerId === user.id?.toString()
    || (user.employeeId && managerId === user.employeeId.toString())
  );

  // Same stale-snapshot fallback (see getPendingRequestsForAdmin's matching
  // fix for why the request needs to be visible in the first place too).
  if (!isAssignedManager) {
    const employee = await getCurrentEmployeeForRequest(request);
    isAssignedManager = isManagerOfEmployee(user, employee);
  }

  return Boolean(
    isAssignedManager
    && (user.role === "Manager" || user.permissions?.includes("APPROVE_MANAGER_REQUESTS"))
  );
};

const formatPayrollCycle = (month, year) => {
  if (!month || !year) return "the configured payroll cycle";
  return `${String(month).padStart(2, "0")}/${year}`;
};

// Finds the User account for a manager/finance-manager referenced by their
// Employee._id, falling back to an email match (and healing the link) when their
// User document never got `employeeId` populated - this happens for anyone
// onboarded via bulk Excel import, which creates Employee records but never
// creates/links a User account, unlike the single "Add Employee" form. Without
// this fallback, an otherwise-correct designatedManager/designatedFinanceManager
// assignment silently fails to route anything to them until they personally log
// in once (which only heals their own session, not other people's requests).
const resolveUserByEmployeeIdWithEmailFallback = async (designatedEmployeeId) => {
  if (!designatedEmployeeId) return null;

  const directUser = await User.findById(designatedEmployeeId).select("_id name role employeeId");
  if (directUser) return directUser;

  const linkedUser = await User.findOne({ employeeId: designatedEmployeeId }).select("_id name role employeeId");
  if (linkedUser) return linkedUser;

  const designatedEmployee = await Employee.findById(designatedEmployeeId).select("email");
  if (!designatedEmployee?.email) return null;

  const byEmail = await User.findOne({
    email: { $regex: new RegExp(`^${escapeRegex(designatedEmployee.email)}$`, "i") }
  }).select("_id name role employeeId email");
  if (byEmail && !byEmail.employeeId) {
    byEmail.employeeId = designatedEmployeeId;
    await byEmail.save();
  }
  return byEmail;
};

const resolveManagerRecipient = async (employee) => {
  if (!employee?.designatedManager) return null;
  return resolveUserByEmployeeIdWithEmailFallback(employee.designatedManager);
};

const resolveFinanceRecipient = async (employee) => {
  if (employee?.designatedFinanceManager) {
    const financeUser = await resolveUserByEmployeeIdWithEmailFallback(employee.designatedFinanceManager);
    if (financeUser) return financeUser;
  }

  // No explicit designatedFinanceManager - fall back to a role holder. Prefer roles that are
  // actually named for finance ("Finance Manager", "Finance") over generic roles (Admin, HR
  // Manager) that merely happen to also carry APPROVE_FINANCE_REQUESTS - otherwise the request
  // can land on an arbitrary admin account nobody is watching for loan approvals.
  const financeRoles = await Master.find({
    type: "ROLE",
    permissions: { $in: ["APPROVE_FINANCE_REQUESTS", "ALL"] }
  }).select("name");
  const roleNames = financeRoles.map((item) => item.name);
  if (!roleNames.includes("Finance Manager")) {
    roleNames.push("Finance Manager");
  }

  const dedicatedFinanceRoleNames = roleNames.filter((name) => /^finance/i.test(name));
  const preferredRoleNames = dedicatedFinanceRoleNames.length ? dedicatedFinanceRoleNames : roleNames;

  return User.findOne({ role: { $in: preferredRoleNames } }).select("_id name role employeeId");
};

/**
 * Helper to notify all Admins and HR (Authorized Users)
 */
const notifyAdmins = async (title, message, link, { hrOnly = false } = {}) => {
  try {
    // 1. Find roles that have 'APPROVE_REQUESTS' or 'ALL' permission
    const authorizedRoles = await Master.find({
      type: 'ROLE',
      permissions: { $in: ['APPROVE_REQUESTS', 'ALL'] }
    }).select('name permissions');

    // hrOnly (HR stage): skip non-HR roles that merely hold APPROVE_REQUESTS
    // (e.g. Finance Manager) - they cannot act at that stage.
    const roleNames = authorizedRoles
      .filter(r => !hrOnly || /^HR/i.test(r.name || "") || r.permissions?.includes("ALL"))
      .map(r => r.name);

    // 2. Add 'Admin' as it always has 'ALL' permission
    if (!roleNames.includes("Admin")) roleNames.push("Admin");

    // 3. Find users with these roles
    const admins = await User.find({ role: { $in: roleNames } });

    for (const admin of admins) {
      await createNotification({
        recipient: admin._id,
        title,
        message,
        type: "REQUEST",
        link
      });
    }
  } catch (error) {
    console.error("Notify Admins Error:", error);
  }
};

const notifyFinanceApprovers = async (title, message, link, designatedFinanceManager = null) => {
  try {
    if (designatedFinanceManager) {
      await createNotification({
        recipient: designatedFinanceManager,
        title,
        message,
        type: "REQUEST",
        link
      });
      return;
    }

    const authorizedRoles = await Master.find({
      type: "ROLE",
      permissions: { $in: ["APPROVE_FINANCE_REQUESTS", "ALL"] }
    }).select("name");

    const roleNames = authorizedRoles.map((r) => r.name);
    if (!roleNames.includes("Finance Manager")) {
      roleNames.push("Finance Manager");
    }

    const financeApprovers = await User.find({ role: { $in: roleNames } }).select("_id");
    for (const approver of financeApprovers) {
      await createNotification({
        recipient: approver._id,
        title,
        message,
        type: "REQUEST",
        link
      });
    }
  } catch (error) {
    console.error("Notify Finance Approvers Error:", error);
  }
};

const markLeaveAttendance = async (userId, fromDate, toDate, leaveType = null, isPaid = true, isHalfDay = false, leavePayStatus = "FULLY_PAID", leaveDates = null) => {
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");

  const employee = await Employee.findOne({ email: user.email });
  if (!employee) {
    throw new Error("Employee not found for leave request");
  }

  // Only the real leave dates get an "On Leave" row - weekly offs/holidays inside the range
  // are left alone. Requests created before this rule have no stored dates, so derive them.
  const dates = Array.isArray(leaveDates) && leaveDates.length
    ? leaveDates
    : listLeaveDates(fromDate, toDate, employee, await getLeaveCalendarContext());

  const marked = [];
  const skippedPunchDates = [];
  for (const dateStr of dates) {
    // A day the employee actually badged in is kept as worked (the punch wins): never wipe
    // real check-in/out data to write a leave row. Such a day is not debited from the wallet.
    const existing = await Attendance.findOne({ employee: employee._id, date: dateStr });
    if (existing && existing.status !== "On Leave" && existing.checkIn) {
      skippedPunchDates.push(dateStr);
      continue;
    }

    await Attendance.findOneAndUpdate(
      { employee: employee._id, date: dateStr },
      {
        employee: employee._id,
        date: dateStr,
        status: "On Leave",
        checkIn: null,
        checkOut: null,
        workHours: isHalfDay ? "0.5 days" : null,
        shift: "Day Shift",
        leaveType,
        isPaid,
        leavePayStatus,
        leaveDuration: isHalfDay ? 0.5 : 1
      },
      { upsert: true, new: true }
    );
    marked.push(dateStr);
  }
  return { marked, skippedPunchDates };
};

// Generate next request ID (REQ001, REQ002, etc.)
//
// Constrained to strictly "REQ" + digits: this DB also has legacy/test requestIds like
// "REQZZTW1", "REQZZTW2" (e.g. seeded test data) that don't follow that shape. A plain
// `sort({ requestId: -1 })` over ALL requestIds is a lexicographic STRING sort, and
// those alpha-suffixed ids sort ahead of every real "REQ0xx" one ('Z' > any digit in
// ASCII) - so `lastRequest.requestId` was picking one of those, `parseInt("ZZTW2")` was
// NaN, and the resulting "REQNaN" got written to the DB, permanently colliding on the
// unique index for every request created afterward. Matching only well-formed ids here
// keeps the sort meaningful and skips that legacy data instead of tripping over it.
const generateRequestId = async () => {
  const lastRequest = await Request.findOne({ requestId: { $regex: /^REQ\d+$/ } }).sort({ requestId: -1 });

  if (!lastRequest || !lastRequest.requestId) {
    return "REQ001";
  }

  const lastNumber = parseInt(lastRequest.requestId.replace("REQ", ""));
  const nextNumber = lastNumber + 1;
  return `REQ${nextNumber.toString().padStart(3, "0")}`;
};

// ✅ UPDATED: Get request type label for emails
const getRequestTypeLabel = (request) => {
  if (request.requestType === "SALARY") {
    // Check details.subType (fallback to root subType for legacy)
    const type = request.details?.subType || request.subType;
    return type === "loan" ? "Loan Application" : "Salary Advance";
  }
  return request.requestType;
};

// ✅ UPDATED: Email helper functions with dynamic subject lines
const sendSalaryAdvanceSubmissionEmail = async (request, employeeUser) => {
  try {
    if (!process.env.SMTP_EMAIL || !process.env.SMTP_APP_PASSWORD) {
      // console.error("❌ Email configuration missing");
      return;
    }

    const hrAdmins = await User.find({ role: { $regex: /^(admin|super admin|hr.*)$/i } });
    const financeTeam = await User.find({ role: { $in: ["Finance", "Finance Manager"] } });

    const toEmails = [
      ...hrAdmins.map(admin => admin.email),
      ...financeTeam.map(finance => finance.email)
    ].filter(email => email);

    if (toEmails.length === 0) {
      console.warn("⚠️ No HR/Finance users found, using SMTP email as fallback");
      toEmails.push(process.env.SMTP_EMAIL);
    }

    let ccEmails = [];
    if (employeeUser.employeeId) {
      const employee = await Employee.findById(employeeUser.employeeId);
      if (employee?.reportingManager) {
        const manager = await User.findById(employee.reportingManager);
        if (manager?.email) ccEmails.push(manager.email);
      }
    }

    // ✅ Dynamic subject based on subType
    const type = request.details?.subType || request.subType;
    const requestLabel = type === "loan" ? "Loan Request" : "Salary Advance Request";
    const subject = `${requestLabel} Submitted – ${employeeUser.name}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">${requestLabel} Submitted</h2>
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px;">
          <p><strong>Employee Name:</strong> ${employeeUser.name}</p>
          <p><strong>Request ID:</strong> ${request.requestId}</p>
          <p><strong>Request Type:</strong> ${requestLabel}</p>
          <p><strong>Requested Amount:</strong> AED ${request.details.amount || 'N/A'}</p>
          ${type === 'loan' ? `<p><strong>Repayment Period:</strong> ${request.details.repaymentPeriod || 'N/A'}</p>` : ''}
          <p><strong>Reason:</strong> ${request.details.reason || 'N/A'}</p>
          <p><strong>Submitted Date:</strong> ${new Date(request.submittedAt).toLocaleDateString()}</p>
        </div>
        <p style="margin-top: 20px; color: #666;">Please review this request in the HRMS system.</p>
      </div>
    `;

    const emailOptions = { to: toEmails.join(', '), subject, html };
    if (ccEmails.length > 0) emailOptions.cc = ccEmails.join(', ');

    await sendEmail(emailOptions);
    // console.log(`✅ ${requestLabel} submission email sent successfully`);
  } catch (error) {
    // console.error("❌ Failed to send submission email:", error);
  }
};

const sendSalaryAdvanceApprovalEmail = async (request, employeeUser) => {
  try {
    if (!employeeUser.email) {
      console.error("❌ Employee email not found");
      return;
    }

    // ✅ Dynamic subject based on subType
    const type = request.details?.subType || request.subType;
    const requestLabel = type === "loan" ? "Loan Request" : "Salary Advance Request";
    const subject = `${requestLabel} Approved`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #28a745;">${requestLabel} Approved</h2>
        <div style="background-color: #d4edda; padding: 20px; border-radius: 5px;">
          <p><strong>Dear ${employeeUser.name},</strong></p>
          <p>Your ${requestLabel.toLowerCase()} has been approved.</p>
          <p><strong>Request ID:</strong> ${request.requestId}</p>
          <p><strong>Approved Amount:</strong> AED ${request.details.amount || 'N/A'}</p>
          ${type === 'loan' ? `<p><strong>Repayment Period:</strong> ${request.details.repaymentPeriod || 'N/A'}</p>` : ''}
          <p><strong>Effective Date:</strong> ${new Date(request.approvedAt).toLocaleDateString()}</p>
        </div>
        <p style="margin-top: 20px; color: #666;">The amount will be processed according to the company's payroll schedule.</p>
      </div>
    `;

    await sendEmail({ to: employeeUser.email, subject, html });
    // console.log(`✅ ${requestLabel} approval email sent successfully`);
  } catch (error) {
    // console.error("❌ Failed to send approval email:", error);
  }
};

const sendSalaryAdvanceRejectionEmail = async (request, employeeUser) => {
  try {
    if (!employeeUser.email) {
      console.error("❌ Employee email not found");
      return;
    }

    // ✅ Dynamic subject based on subType
    const type = request.details?.subType || request.subType;
    const requestLabel = type === "loan" ? "Loan Request" : "Salary Advance Request";
    const subject = `${requestLabel} Rejected`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #dc3545;">${requestLabel} Rejected</h2>
        <div style="background-color: #f8d7da; padding: 20px; border-radius: 5px;">
          <p><strong>Dear ${employeeUser.name},</strong></p>
          <p>Your ${requestLabel.toLowerCase()} has been rejected.</p>
          <p><strong>Request ID:</strong> ${request.requestId}</p>
          <p><strong>Rejection Reason:</strong> ${request.rejectionReason || 'No reason provided'}</p>
        </div>
        <p style="margin-top: 20px; color: #666;">If you have any questions, please contact HR or Finance department.</p>
      </div>
    `;

    await sendEmail({ to: employeeUser.email, subject, html });
    // console.log(`✅ ${requestLabel} rejection email sent successfully`);
  } catch (error) {
    // console.error("❌ Failed to send rejection email:", error);
  }
};

// ✅ UPDATED: Create a new request with subType support
export const createRequest = async (req, res) => {
  try {
    const { requestType, subType } = req.body;
    const details = safeJsonParse(req.body.details, req.body.details || {});
    const userId = req.user.id;

    if (!requestType || !details) {
      return res.status(400).json({
        success: false,
        message: "Request type and details are required"
      });
    }

    if (!["LEAVE", "SALARY", "DOCUMENT"].includes(requestType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request type"
      });
    }

    const employeeUser = await User.findById(userId);
    const employee = employeeUser?.employeeId
      ? await Employee.findById(employeeUser.employeeId)
      : await Employee.findOne({ email: { $regex: new RegExp(`^${employeeUser?.email || ""}$`, "i") } });

    if (requestType === "LEAVE") {
      if (!details.fromDate || !details.toDate) {
        return res.status(400).json({
          success: false,
          message: "From date and to date are required for leave requests"
        });
      }

      if (new Date(details.toDate) < new Date(details.fromDate)) {
        return res.status(400).json({
          success: false,
          message: "Leave end date cannot be earlier than start date"
        });
      }

      // Weekly offs and company holidays inside the range are NOT leave days: they are not
      // counted, not debited from the wallet and get no "On Leave" row. Without an Employee
      // record (no weekly-off settings to read) fall back to plain calendar days.
      const leaveCtx = await getLeaveCalendarContext();
      const leaveCalc = employee
        ? countLeaveDays(details.fromDate, details.toDate, employee, leaveCtx, { isHalfDay: !!details.isHalfDay })
        : null;
      const calendarDays = getLeaveDays(details);
      const numberOfDays = round2(leaveCalc ? leaveCalc.days : calendarDays);
      if (!numberOfDays) {
        return res.status(400).json({
          success: false,
          message: calendarDays
            ? "The selected dates are all weekly offs or holidays - there is no leave day to apply for."
            : "Unable to calculate leave days for the selected dates"
        });
      }

      // "Include in probation?" (Masters > Leave Types): reject types HR has closed to
      // probationers when the leave starts inside the probation period.
      if (details.leaveTypeId && employee && isEmployeeOnProbation(employee, details.fromDate || details.startDate)) {
        const requestedLeaveType = await Master.findOne({ _id: details.leaveTypeId, type: "LEAVE_TYPE" }).select("name metadata");
        if (requestedLeaveType && !isLeaveTypeAllowedInProbation(requestedLeaveType)) {
          return res.status(400).json({
            success: false,
            message: `${requestedLeaveType.name} is not available during probation.`
          });
        }
      }

      // Wallet balance check — employees can't self-submit past their balance.
      // Advance leave (going negative before eligibility) is an HR-only action
      // via a separate endpoint, not this self-service submission.
      if (details.leaveTypeId && employee) {
        const wallet = await LeaveWallet.findOne({ employee: employee._id, leaveType: details.leaveTypeId });
        const balance = wallet?.balanceDays ?? 0;
        if (numberOfDays > balance) {
          return res.status(400).json({
            success: false,
            message: `Insufficient leave balance. Available: ${balance} day(s), requested: ${numberOfDays}. Contact HR for an advance leave request.`
          });
        }
      }

      const sickLeave = isSickLeave(details);
      const sickLeaveMaster = sickLeave
        ? await Master.findOne({ type: "LEAVE_TYPE", name: /sick/i })
        : null;

      // Annual sick-leave cap (cumulative absolute, configurable via the Sick Leave
      // master's metadata.unpaidThresholdDays). Once the employee's approved sick days
      // for this calendar year would exceed it, reject the request at submission. Counts
      // cumulatively across all approved Sick Leave that year - mirrors the per-year
      // tallying payrollController's getApprovedLeavesMap does for pay tiers, single
      // employee here. 0/unset = no cap. Only guards against ALREADY-APPROVED requests
      // (same limitation as the wallet-balance check above).
      if (sickLeave) {
        const capRaw = Number(sickLeaveMaster?.metadata?.unpaidThresholdDays);
        const cap = Number.isFinite(capRaw) && capRaw > 0 ? capRaw : null;
        if (cap) {
          const requestYear = new Date(details.fromDate).getFullYear();
          const priorLeaveRequests = await Request.find({
            userId,
            requestType: "LEAVE",
            status: "APPROVED"
          }).select("details");
          const priorSickDaysThisYear = priorLeaveRequests.reduce((sum, r) => {
            const d = r.details || {};
            if (!isSickLeave(d)) return sum;
            const start = d.fromDate || d.startDate;
            if (!start || new Date(start).getFullYear() !== requestYear) return sum;
            return sum + Number(d.numberOfDays || 0);
          }, 0);
          if (priorSickDaysThisYear + numberOfDays > cap) {
            return res.status(400).json({
              success: false,
              message: `This request would exceed the annual sick leave cap of ${cap} day(s) — ${priorSickDaysThisYear} day(s) already approved this year. Contact HR.`
            });
          }
        }
      }

      let storedMedicalDoc = null;

      if (req.file) {
        storedMedicalDoc = await storeUploadedFile({
          file: req.file,
          folder: "leave-medical-documents",
          preferS3: true
        });
      }

      // Sick-leave medical document requirement is now enforced at submission, not
      // just advisory - threshold is configurable via the Sick Leave master's
      // metadata (Masters > HR Management > Leave Types), defaulting to "more than 1
      // consecutive day" if unset. Rejecting here (rather than just flagging pay
      // status like before) means an employee can no longer silently submit a
      // multi-day sick leave with no supporting document at all.
      if (sickLeave && !storedMedicalDoc) {
        const docThresholdRaw = Number(sickLeaveMaster?.metadata?.medicalDocRequiredAfterDays);
        const docThreshold = Number.isFinite(docThresholdRaw) ? docThresholdRaw : 1;
        if (numberOfDays > docThreshold) {
          return res.status(400).json({
            success: false,
            message: `A medical document is required for sick leave longer than ${docThreshold} day(s). Please attach one and resubmit.`
          });
        }
      }

      details.numberOfDays = numberOfDays;
      if (leaveCalc) {
        details.leaveDates = leaveCalc.dates;
        details.offDaysExcluded = round2(calendarDays - numberOfDays);
      }
      details.medicalDocumentRequired = sickLeave && numberOfDays > 1;
      details.hasMedicalDocument = Boolean(storedMedicalDoc);
      details.medicalDocumentPath = storedMedicalDoc?.filePath || "";
      details.medicalDocumentUrl = storedMedicalDoc?.fileUrl || "";
      details.medicalDocumentStorage = storedMedicalDoc?.storage || "LOCAL";
      details.leavePayStatus = details.hasMedicalDocument
        ? "FULLY_PAID"
        : (sickLeave && numberOfDays > 1 ? "UNPAID_FROM_DAY_2" : "FULLY_PAID");
    }

    // ✅ Standardized subType handling
    if (requestType === "SALARY") {
      // Logic: Prefer details.subType
      const type = (details && details.subType) || subType || null;

      if (!type || !["salary_advance", "loan"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid sub type for salary request (must be 'salary_advance' or 'loan')"
        });
      }

      // Ensure details has subType set (if it came from root body)
      if (details && !details.subType) {
        details.subType = type;
      }

      const requestedAmount = Number(details.amount);
      if (Number.isFinite(requestedAmount)) {
        details.requestedAmount = details.requestedAmount ?? requestedAmount;
      }
    }

    const requestId = await generateRequestId();
    // Loans specifically go Manager -> Finance (Item 1) - salary advances still skip
    // straight to Finance, matching the client's exact wording ("the loan is
    // approved... unnecessary here because manager and finance manager are the same
    // person"), not a blanket change to every SALARY subType.
    const isLoanRequest = requestType === "SALARY" && details?.subType === "loan";
    const managerUser = (requestType === "LEAVE" || isLoanRequest) ? await resolveManagerRecipient(employee) : null;
    const financeUser = requestType === "SALARY" ? await resolveFinanceRecipient(employee) : null;
    const requiresManagerApproval = (requestType === "LEAVE" || isLoanRequest) && Boolean(managerUser?._id);
    const requiresFinanceApproval = requestType === "SALARY" && Boolean(financeUser?._id);

    const request = await Request.create({
      userId,
      requestId,
      requestType,
      details,
      designatedManager: managerUser?._id || null,
      designatedFinanceManager: financeUser?._id || null,
      currentApprovalStage: requiresManagerApproval ? "MANAGER" : (requiresFinanceApproval ? "FINANCE" : "HR"),
      managerApproval: {
        status: requiresManagerApproval ? "PENDING" : "SKIPPED"
      },
      financeApproval: {
        status: requiresFinanceApproval ? "PENDING" : "SKIPPED"
      },
      hrApproval: {
        status: "PENDING"
      },
      status: "PENDING",
      submittedAt: new Date(),
      finalPayImpact: requestType === "LEAVE" && details.leavePayStatus === "UNPAID_FROM_DAY_2" ? "UNPAID" : "NONE"
    });

    // Send notifications
    if (employeeUser) {
      if (requestType === "SALARY") {
        sendSalaryAdvanceSubmissionEmail(request, employeeUser).catch(e => console.error("Email error:", e));
      }

      if (requiresManagerApproval && managerUser?._id) {
        createNotification({
          recipient: managerUser._id,
          title: isLoanRequest ? "Loan request awaiting manager approval" : "Leave request awaiting manager approval",
          message: isLoanRequest
            ? `${employeeUser.name} submitted a loan request (${request.requestId}).`
            : `${employeeUser.name} submitted leave request ${request.requestId}.`,
          type: "REQUEST",
          link: "/app/requests"
        }).catch(e => console.error("Notify error:", e));
      } else if (requiresFinanceApproval && financeUser?._id) {
        notifyFinanceApprovers(
          "Salary request awaiting finance approval",
          `${employeeUser.name} submitted ${details.subType === "loan" ? "a loan request" : "a salary advance request"} (${request.requestId}).`,
          "/app/requests",
          financeUser._id
        ).catch(e => console.error("Notify error:", e));
      } else {
        notifyAdmins(
          `New ${requestType} Request`,
          `${employeeUser.name} submitted a new ${requestType.toLowerCase()} request (${request.requestId}).`,
          `/app/requests`,
          { hrOnly: true }
        ).catch(e => console.error("Notify error:", e));
      }
    }

    return res.status(201).json({
      success: true,
      message: "Request submitted successfully",
      data: request
    });
  } catch (error) {
    // console.error("Create request error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit request"
    });
  }
};

// Get all requests for the current user
// GET /api/requests/leave-preview?from=YYYY-MM-DD&(to=YYYY-MM-DD | days=N)&half=1
// Working-day preview for the leave form: weekly offs and company holidays inside the range
// are not leave days. Given `to` returns the count; given `days` returns the matching to-date.
export const getLeavePreview = async (req, res) => {
  try {
    const { from, to, days, half } = req.query;
    if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(String(from))) {
      return res.status(400).json({ success: false, message: "from (YYYY-MM-DD) is required" });
    }
    const employeeUser = await User.findById(req.user.id);
    const employee = employeeUser?.employeeId
      ? await Employee.findById(employeeUser.employeeId)
      : await Employee.findOne({ email: { $regex: new RegExp(`^${escapeRegex(employeeUser?.email || "")}$`, "i") } });
    const ctx = await getLeaveCalendarContext();
    const isHalfDay = half === "1" || half === "true";

    if (days !== undefined && days !== "" && !isHalfDay) {
      const wanted = round2(Number(days));
      if (!(wanted > 0)) return res.status(400).json({ success: false, message: "days must be greater than 0" });
      const dates = leaveDatesForCount(from, wanted, employee, ctx);
      const toDate = dates.length ? dates[dates.length - 1] : from;
      return res.json({ success: true, from, toDate, numberOfDays: round2(dates.length), dates });
    }

    const toDate = to && /^\d{4}-\d{2}-\d{2}$/.test(String(to)) ? String(to) : from;
    const calc = countLeaveDays(from, toDate, employee, ctx, { isHalfDay });
    const calendarDays = getLeaveDays({ fromDate: from, toDate, isHalfDay });
    return res.json({
      success: true,
      from,
      toDate,
      numberOfDays: round2(calc.days),
      offDaysExcluded: round2(Math.max(0, calendarDays - calc.days)),
      dates: calc.dates
    });
  } catch (error) {
    console.error("Leave preview error:", error);
    res.status(500).json({ success: false, message: "Unable to calculate leave days" });
  }
};

export const getMyRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    const { type, status, subType } = req.query;

    const query = { userId: userId };
    if (type) query.requestType = type;

    if (status) query.status = status;
    if (subType) {
      if (type === 'SALARY') query["details.subType"] = subType;
      // Also check root subType just in case of inconsistent data? 
      // But query["$or"] = [{subType: subType}, {"details.subType": subType}] might be safer?
      // For now, let's just target details.subType as per our finding.
      else query["details.subType"] = subType;
    }

    // ✅ If type is SALARY (Loans), filter by status if provided or default to meaningful ones?
    // User asked to hide rejected/pending. So strict filter? 
    // Actually, usually headers send status. Let's check if we want to force it or allow query param.
    if (status) query.status = status;
    // If specifically for "Loans Tab" which implies active/approved loans:
    // We can rely on frontend sending ?status=APPROVED or we can filtering here.
    // Let's support the `status` query param first, then check frontend.

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const total = await Request.countDocuments(query);

    const requests = await Request.find(query)
      .populate("approvedBy", "name role")
      .populate("withdrawnBy", "name")
      .populate("managerApproval.actedBy", "name role")
      .populate("financeApproval.actedBy", "name role")
      .populate("hrApproval.actedBy", "name role")
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-__v");

    return res.status(200).json({
      success: true,
      message: "Requests fetched successfully",
      data: requests,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    // console.error("Get my requests error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch requests"
    });
  }
};

// Withdraw a request (only for PENDING requests)
export const withdrawRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const request = await Request.findOne({ _id: id, userId });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found"
      });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Only pending requests can be withdrawn"
      });
    }

    request.status = "WITHDRAWN";
    request.withdrawnBy = userId;
    request.withdrawnAt = new Date();
    await request.save();

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name")
      .populate("withdrawnBy", "name");

    return res.status(200).json({
      success: true,
      message: "Request withdrawn successfully",
      data: populatedRequest
    });
  } catch (error) {
    // console.error("Withdraw request error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to withdraw request"
    });
  }
};

// Get all pending requests (ADMIN)
// Get all pending requests (ADMIN)
export const getPendingRequestsForAdmin = async (req, res) => {
  try {
    const { type, subType, status, page = 1, limit = 10 } = req.query;

    let query = {};
    const isManagerOnlyRole = req.user.role === "Manager";
    const canApproveHr = !isManagerOnlyRole && isHrApprover(req.user);
    // Loans/advances: the HR stage is Admin/HR only (see isStrictHrApprover).
    const canApproveHrSalary = !isManagerOnlyRole && isStrictHrApprover(req.user);
    const canApproveFinance = (
      req.user.role === "Finance Manager"
      || /^Finance/i.test(req.user.role || "")
      || req.user.permissions?.includes("APPROVE_FINANCE_REQUESTS")
      || req.user.permissions?.includes("ALL")
    );
    const canApproveManager = req.user.role === "Manager" || req.user.permissions?.includes("APPROVE_MANAGER_REQUESTS");

    // Filter by Status (Default: ALL if not specified, to match legacy behavior)
    if (status) {
      query.status = status;
    }

    // Filter by Request Type (LEAVE, SALARY, DOCUMENT)
    if (type) {
      query.requestType = type.toUpperCase();
    }

    // Filter by Sub Type (salary_advance, loan)
    // Filter by Sub Type (salary_advance, loan)
    if (subType) {
      query.$or = [
        { subType: subType },
        { "details.subType": subType }
      ];
    }

    const managerScope = [];
    if (req.user?._id) {
      managerScope.push(req.user._id);
    }
    if (req.user?.employeeId) {
      managerScope.push(req.user.employeeId);
    }

    const financeScope = [];
    if (req.user?._id) {
      financeScope.push(req.user._id);
    }
    if (req.user?.employeeId) {
      financeScope.push(req.user.employeeId);
    }

    // Stale-snapshot fallback: Request.designatedManager is resolved once at
    // submission time and never re-resolved. If an employee's Employee.
    // designatedManager was reassigned AFTER their request was submitted, the
    // request's stored snapshot still points to the OLD manager - so it would
    // never show up in the NEW manager's pending list at all (matching
    // isManagerApprover's identical live-lookup fallback for the action-button
    // check, which is moot if the request isn't even visible here first).
    // Resolved per STAGE: someone who is only an employee's finance designee must not
    // be handed that employee's MANAGER-stage request (they can't act on it - it showed
    // as a dead "Waiting for manager approval" row), and vice versa. Both lists are
    // identical for a person who holds both roles for the employee.
    const reportUserIdsFor = async (field) => {
      if (!req.user?.employeeId) return [];
      const reports = await Employee.find({ [field]: req.user.employeeId }).select("_id email");
      const reportEmployeeIds = reports.map((e) => e._id);
      const reportEmails = reports.map((e) => e.email).filter(Boolean);
      const reportUsers = await User.find({
        $or: [
          { employeeId: { $in: reportEmployeeIds } },
          ...(reportEmails.length ? [{ email: { $in: reportEmails.map((e) => new RegExp(`^${escapeRegex(e)}$`, "i")) } }] : [])
        ]
      }).select("_id");
      return reportUsers.map((u) => u._id);
    };
    const managerReportUserIds = await reportUserIdsFor("designatedManager");
    const financeReportUserIds = await reportUserIdsFor("designatedFinanceManager");

    if (!canApproveHr) {
      // Was two mutually-exclusive branches (manager-only XOR finance-only) that only
      // ever checked canApproveFinance to decide between them - a non-HR approver who
      // holds BOTH permissions (exactly Item 1's same-person Manager+Finance case)
      // fell into the finance-only branch and lost all visibility into their own
      // MANAGER-stage pending requests, since canApproveManager was never consulted
      // here at all.
      const nonHrStageFilters = [];
      if (canApproveManager) {
        nonHrStageFilters.push({
          currentApprovalStage: "MANAGER",
          $or: [
            { designatedManager: { $in: managerScope } },
            { userId: { $in: managerReportUserIds } }
          ]
        });
      }
      if (canApproveFinance) {
        nonHrStageFilters.push({
          currentApprovalStage: "FINANCE",
          $or: [
            { designatedFinanceManager: { $in: financeScope } },
            { userId: { $in: financeReportUserIds } }
          ]
        });
      }
      query.$and = query.$and || [];
      query.$and.push({ $or: nonHrStageFilters.length ? nonHrStageFilters : [{ _id: null }] });
    } else if (!req.query.stage) {
      const stageFilters = [
        canApproveHrSalary
          ? { currentApprovalStage: "HR" }
          : { currentApprovalStage: "HR", requestType: { $ne: "SALARY" } }
      ];

      if (canApproveManager) {
        stageFilters.push({
          currentApprovalStage: "MANAGER",
          $or: [
            { designatedManager: { $in: managerScope } },
            { userId: { $in: managerReportUserIds } }
          ]
        });
      } else if (canApproveHr) {
        stageFilters.push({ currentApprovalStage: "MANAGER" });
      }

      if (canApproveFinance) {
        stageFilters.push({
          currentApprovalStage: "FINANCE",
          $or: [
            { designatedFinanceManager: { $in: financeScope } },
            { userId: { $in: financeReportUserIds } }
          ]
        });
      } else if (canApproveHr) {
        stageFilters.push({ currentApprovalStage: "FINANCE" });
      }

      // HR/Admin also gets COMPLETED-stage (already-decided) requests in this same
      // default fetch - the frontend's "Requests History" panel (AdminRequests.jsx)
      // reads its history list from this same query with no `stage` param, so without
      // this the panel's search/type/status filters render but the list underneath is
      // always empty for HR/Admin (every finished request's currentApprovalStage is
      // "COMPLETED", which none of the active-stage filters above ever match).
      if (canApproveHr) {
        stageFilters.push({ currentApprovalStage: "COMPLETED" });
      }

      query.$and = query.$and || [];
      query.$and.push({
        $or: stageFilters
      });
    }

    // Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const totalRequests = await Request.countDocuments(query);

    const findRequests = (q) => Request.find(q)
      .populate("userId", "name email department avatar role") // Added more user details
      .populate("designatedManager", "name role")
      .populate("designatedFinanceManager", "name role")
      .populate("managerApproval.actedBy", "name role")
      .populate("financeApproval.actedBy", "name role")
      .populate("hrApproval.actedBy", "name role")
      .sort({ submittedAt: -1 });

    // The approvals page asks for this list with no paging params, and HR/Admin's query also
    // pulls in every COMPLETED request (the "Requests History" panel). One newest-first page
    // of 10 meant the 10 most recent items of ANY status filled it, so a request still waiting
    // on someone but submitted a bit earlier (e.g. a loan waiting at the finance or HR stage)
    // never appeared in the pending list at all. Without explicit paging: return EVERY request
    // still awaiting action, plus the latest 100 completed ones for the history panel.
    const explicitPaging = req.query.limit !== undefined || req.query.page !== undefined;
    let requests;
    if (explicitPaging) {
      requests = await findRequests(query).skip(skip).limit(limitNum);
    } else {
      const [awaiting, history] = await Promise.all([
        findRequests({ $and: [query, { currentApprovalStage: { $ne: "COMPLETED" } }] }),
        findRequests({ $and: [query, { currentApprovalStage: "COMPLETED" }] }).limit(100)
      ]);
      requests = [...awaiting, ...history];
    }

    // The list is visible to more people than can actually act on each row (e.g. a
    // finance-only designee sees the employee's MANAGER-stage loan; HR sees every
    // stage). The UI used to re-derive "can this viewer act?" from a snapshot-only
    // id compare, which diverged from the real check updateRequestStatus applies
    // (live employee fallback, permission rules) - leaving a dead "Waiting for ..."
    // badge where the backend would have accepted the click. Compute it here with
    // the exact same helpers instead, and say who the row is waiting on.
    const viewerId = (req.user._id || req.user.id)?.toString();
    const data = await Promise.all(requests.map(async (doc) => {
      const plain = doc.toObject();
      // Helpers compare raw ids, but the response copy has them populated.
      const raw = {
        requestType: doc.requestType,
        userId: doc.userId?._id || doc.userId,
        designatedManager: doc.designatedManager?._id || doc.designatedManager,
        designatedFinanceManager: doc.designatedFinanceManager?._id || doc.designatedFinanceManager
      };
      const isOwnRequest = raw.userId?.toString() === viewerId;
      const stage = doc.currentApprovalStage;
      let canActNow = false;
      let alsoFinanceApprover = false;
      if (!isOwnRequest) {
        if (stage === "MANAGER") {
          canActNow = await isManagerApprover(req.user, raw);
          if (canActNow && doc.financeApproval?.status === "PENDING") {
            alsoFinanceApprover = await isFinanceApprover(req.user, raw);
          }
        } else if (stage === "FINANCE") {
          canActNow = await isFinanceApprover(req.user, raw);
        } else if (stage === "HR") {
          canActNow = isHrApproverForRequest(req.user, raw);
        }
      }
      const awaiting = stage === "MANAGER" ? doc.designatedManager
        : stage === "FINANCE" ? doc.designatedFinanceManager
        : null;
      return {
        ...plain,
        canActNow,
        alsoFinanceApprover,
        awaitingApproverName: awaiting?.name || null
      };
    }));

    res.status(200).json({
      success: true,
      count: data.length,
      limit: explicitPaging ? limitNum : data.length,
      page: pageNum,
      totalPages: explicitPaging ? Math.ceil(totalRequests / limitNum) : 1,
      totalDocs: totalRequests,
      data
    });
  } catch (error) {
    // console.error("Admin pending requests error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pending requests",
      error: error.message
    });
  }
};


// Update request status (Approve/Reject) - For LEAVE and SALARY requests
export const updateRequestStatus = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { action, rejectionReason } = req.body;

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    if (!["PENDING", "MANAGER_APPROVED", "FINANCE_APPROVED"].includes(request.status)) {
      return res.status(400).json({ success: false, message: "Request already processed" });
    }

    if (request.userId?.toString() === req.user._id?.toString() || request.userId?.toString() === req.user.id?.toString()) {
      return res.status(403).json({ success: false, message: "You cannot approve or reject your own request." });
    }

    const isManagerStage = request.currentApprovalStage === "MANAGER";
    const isFinanceStage = request.currentApprovalStage === "FINANCE";
    const canApproveHr = isHrApproverForRequest(req.user, request);
    const canApproveManager = await isManagerApprover(req.user, request);
    const canApproveFinance = await isFinanceApprover(req.user, request);
    let salaryChangeNotification = null;

    if (isManagerStage && !canApproveManager) {
      return res.status(403).json({ success: false, message: "Waiting for manager approval. Only the designated manager can act on this request." });
    }

    if (isFinanceStage && !canApproveFinance) {
      return res.status(403).json({ success: false, message: "Waiting for finance approval. Only the designated finance manager can act on this request." });
    }

    if (!isManagerStage && !isFinanceStage && !canApproveHr) {
      return res.status(403).json({ success: false, message: "HR approval pending. Only HR/Admin can act on this request." });
    }

    if (action === "APPROVE") {
      if (isManagerStage) {
        request.managerApproval = {
          status: "APPROVED",
          actedBy: req.user.id,
          actedAt: new Date(),
          remarks: req.body.remarks || ""
        };

        // Loans specifically require Manager -> Finance (see createRequest) - unlike
        // LEAVE, which always has financeApproval.status "SKIPPED" and so always goes
        // straight to HR below. Collapse to a single click when the same person holds
        // both the designated-manager and designated-finance-manager role for this
        // employee (Item 1's original ask).
        const loanNeedsFinanceApproval = request.financeApproval?.status === "PENDING";
        const sameApproverHandlesFinance = loanNeedsFinanceApproval
          ? await isFinanceApprover(req.user, request)
          : false;

        if (loanNeedsFinanceApproval && !sameApproverHandlesFinance) {
          request.currentApprovalStage = "FINANCE";
          request.status = "MANAGER_APPROVED";
          await request.save();

          await notifyFinanceApprovers(
            "Loan request awaiting finance approval",
            `Request ${request.requestId} has been approved by the manager and is awaiting finance approval.`,
            "/app/requests",
            request.designatedFinanceManager
          );

          try {
            await createNotification({
              recipient: request.userId,
              title: "Manager Approved Request",
              message: `Your request ${request.requestId} has been approved by your manager and forwarded to finance.`,
              type: "REQUEST",
              link: "/app/requests"
            });
          } catch (notifErr) {
            console.error("Failed to notify employee of manager approval:", notifErr);
          }

          return res.json({
            success: true,
            message: "Request approved by manager and forwarded to finance",
            data: request
          });
        }

        // Same person is the designated manager AND finance manager for this employee: their
        // one approval covers both stages, but HR still gives the final approval - a loan or
        // leave never completes on a manager/finance approval alone.
        if (sameApproverHandlesFinance) {
          request.financeApproval = {
            status: "APPROVED",
            actedBy: req.user.id,
            actedAt: new Date(),
            remarks: "Auto-approved: same person is the designated Finance Manager for this employee."
          };
        }
        request.status = sameApproverHandlesFinance ? "FINANCE_APPROVED" : "MANAGER_APPROVED";
        request.currentApprovalStage = "HR";
        await request.save();

        await notifyAdmins(
          "Request awaiting HR approval",
          `Request ${request.requestId} has been approved by the manager${sameApproverHandlesFinance ? " (also the designated finance manager)" : ""} and is awaiting HR approval.`,
          "/app/requests",
          { hrOnly: true }
        );

        // Notify the employee that the manager approved
        try {
          await createNotification({
            recipient: request.userId,
            title: "Manager Approved Request",
            message: `Your request ${request.requestId} has been approved by your manager and forwarded to HR.`,
            type: "REQUEST",
            link: "/app/requests"
          });
        } catch (notifErr) {
          console.error("Failed to notify employee of manager approval:", notifErr);
        }

        return res.json({
          success: true,
          message: "Request approved by manager and forwarded to HR",
          data: request
        });
      }

      if (isFinanceStage) {
        const financeAmountProvided = req.body.amount !== undefined && req.body.amount !== null && req.body.amount !== "";
        const financeRepaymentProvided = req.body.repaymentPeriod !== undefined && req.body.repaymentPeriod !== null && req.body.repaymentPeriod !== "";
        const financeMonthlyProvided = req.body.monthlyRepaymentAmount !== undefined && req.body.monthlyRepaymentAmount !== null && req.body.monthlyRepaymentAmount !== "";

        if (request.requestType === "SALARY") {
          const requestedAmount = Number(request.details?.requestedAmount ?? request.details?.amount) || 0;
          request.details = {
            ...request.details,
            requestedAmount,
            financeApprovedAmount: financeAmountProvided
              ? Number(req.body.amount)
              : Number(request.details?.financeApprovedAmount ?? request.details?.amount ?? 0),
            financeApprovedRepaymentPeriod: financeRepaymentProvided
              ? Number(req.body.repaymentPeriod)
              : request.details?.financeApprovedRepaymentPeriod ?? request.details?.repaymentPeriod,
            // Loans: monthly repayment amount now drives the term (see the HR-final-stage
            // block below), replacing a directly-picked tenure. Kept alongside the older
            // repaymentPeriod field above for backward compatibility with loans already
            // in-flight when this changed.
            financeApprovedMonthlyRepaymentAmount: financeMonthlyProvided
              ? Number(req.body.monthlyRepaymentAmount)
              : request.details?.financeApprovedMonthlyRepaymentAmount ?? request.details?.monthlyRepaymentAmount,
            financeApprovedAt: new Date(),
            financeApprovedBy: req.user.id
          };
        }

        request.financeApproval = {
          status: "APPROVED",
          actedBy: req.user.id,
          actedAt: new Date(),
          remarks: req.body.remarks || ""
        };
        request.currentApprovalStage = "HR";
        request.status = "FINANCE_APPROVED";
        await request.save();

        await notifyAdmins(
          "Salary request awaiting HR approval",
          `Request ${request.requestId} has been approved by finance and is awaiting HR approval.`,
          "/app/requests",
          { hrOnly: true }
        );

        try {
          await createNotification({
            recipient: request.userId,
            title: "Finance approved request",
            message: `Your ${request.details?.subType === "loan" ? "loan" : "salary advance"} request ${request.requestId} has been approved by finance and forwarded to HR.`,
            type: "REQUEST",
            link: "/app/requests"
          });
        } catch (notifErr) {
          console.error("Failed to notify employee of finance approval:", notifErr);
        }

        return res.json({
          success: true,
          message: "Request approved by finance and forwarded to HR",
          data: request
        });
      }

      if (request.requestType === "SALARY") {
        const previousAmount = Number(request.details?.amount) || 0;
        const previousRepaymentPeriod = request.details?.repaymentPeriod;
        const approvedAmount = req.body.amount !== undefined && req.body.amount !== null && req.body.amount !== ""
          ? Number(req.body.amount)
          : Number(request.details?.financeApprovedAmount ?? request.details?.amount ?? 0);

        request.details.amount = approvedAmount;

        const principal = Number(request.details.amount) || 0;
        const totalRepayment = principal;

        request.details = {
          ...request.details,
          interestRate: 0,
          totalRepaymentAmount: totalRepayment
        };

        const approvedRepaymentPeriod = req.body.repaymentPeriod !== undefined && req.body.repaymentPeriod !== null && req.body.repaymentPeriod !== ""
          ? Number(req.body.repaymentPeriod)
          : request.details?.financeApprovedRepaymentPeriod;

        if (approvedRepaymentPeriod) {
          request.details.repaymentPeriod = Number(approvedRepaymentPeriod);
        }

        // Loans: term is derived from a monthly repayment amount instead of being picked
        // directly - Math.ceil so a smaller final installment absorbs any remainder
        // (payroll's existing Math.min(installment, remaining) already handles that).
        // Falls back to the repaymentPeriod set just above for loans approved before
        // this existed (no monthlyRepaymentAmount on file for them).
        if (request.details?.subType === "loan") {
          const approvedMonthlyRepaymentAmount = req.body.monthlyRepaymentAmount !== undefined && req.body.monthlyRepaymentAmount !== null && req.body.monthlyRepaymentAmount !== ""
            ? Number(req.body.monthlyRepaymentAmount)
            : (request.details?.financeApprovedMonthlyRepaymentAmount ?? request.details?.monthlyRepaymentAmount);

          if (approvedMonthlyRepaymentAmount > 0) {
            request.details.monthlyRepaymentAmount = approvedMonthlyRepaymentAmount;
            request.details.repaymentPeriod = Math.ceil(totalRepayment / approvedMonthlyRepaymentAmount);
          }
        }

        const startCurrentCycle = req.body.startCurrentCycle === true || req.body.startCurrentCycle === "true";
        const startCycle = startCurrentCycle
          ? {
            month: new Date().getMonth() + 1,
            year: new Date().getFullYear()
          }
          : getNextPayrollCycle();

        request.details = {
          ...request.details,
          deductionStartMonth: startCycle.month,
          deductionStartYear: startCycle.year,
          repaymentScheduleOverrides: getScheduleOverrides(request.details)
        };

        salaryChangeNotification = {
          previousAmount,
          newAmount: principal,
          previousRepaymentPeriod,
          newRepaymentPeriod: request.details.repaymentPeriod,
          startMonth: request.details.deductionStartMonth,
          startYear: request.details.deductionStartYear
        };
      }

      request.hrApproval = {
        status: "APPROVED",
        actedBy: req.user.id,
        actedAt: new Date(),
        remarks: req.body.remarks || ""
      };
      request.currentApprovalStage = "COMPLETED";
      request.status = "APPROVED";
      request.approvedBy = req.user.id;
      request.approvedAt = new Date();

      if (request.requestType === "LEAVE") {
        // HR can override the number of days actually being approved (e.g. approve 2 of
        // a requested 3 days) instead of always granting whatever was submitted. Applied
        // BEFORE markLeaveAttendance/debitWallet below, which both trust numberOfDays/
        // toDate off request.details unconditionally - landing the override after those
        // calls would silently mark/debit the wrong day count.
        const approvedDaysOverride = req.body.approvedDays !== undefined && req.body.approvedDays !== null && req.body.approvedDays !== ""
          ? round2(Number(req.body.approvedDays))
          : null;

        // Employee + calendar needed to keep weekly offs/holidays out of the approved days.
        const leaveUser = await User.findById(request.userId);
        const leaveEmployee = leaveUser?.employeeId
          ? await Employee.findById(leaveUser.employeeId)
          : (leaveUser?.email ? await Employee.findOne({ email: leaveUser.email }) : null);
        const leaveCtx = await getLeaveCalendarContext();

        let leaveDates = Array.isArray(request.details.leaveDates) && request.details.leaveDates.length
          ? request.details.leaveDates
          : null;

        if (approvedDaysOverride && approvedDaysOverride > 0 && !request.details.isHalfDay
          && approvedDaysOverride !== request.details.numberOfDays) {
          // The N approved days are the first N real leave days from the start date (weekly
          // offs/holidays are skipped), so toDate is the last of those - not start + N - 1.
          leaveDates = leaveDatesForCount(request.details.fromDate, approvedDaysOverride, leaveEmployee, leaveCtx);
          // Reassign the whole `details` object (not a nested in-place mutation) - `details`
          // is a Mongoose Mixed field, so mutating a nested property alone isn't reliably
          // detected as a change and can silently fail to persist on save().
          request.details = {
            ...request.details,
            toDate: leaveDates.length ? leaveDates[leaveDates.length - 1] : addDaysToYMD(request.details.fromDate, approvedDaysOverride - 1),
            numberOfDays: approvedDaysOverride,
            leaveDates,
            approvedDaysAdjustedBy: req.user.id,
            approvedDaysAdjustedAt: new Date()
          };
        }

        const { fromDate, toDate, leaveType, leaveTypeId, numberOfDays, isPaid, isHalfDay, leavePayStatus } = request.details;
        let punchSkipped = 0;
        if (fromDate && toDate) {
          const markResult = await markLeaveAttendance(
            request.userId,
            fromDate,
            toDate,
            leaveType,
            isPaid,
            isHalfDay,
            leavePayStatus === "HALF_PAID" ? "HALF_PAID" : (leavePayStatus === "UNPAID" ? "UNPAID" : "FULLY_PAID"),
            leaveDates
          );
          // Days the employee actually worked (real punches) are not leave: not debited.
          punchSkipped = markResult.skippedPunchDates.length;
          if (punchSkipped) {
            request.details = { ...request.details, punchSkippedDates: markResult.skippedPunchDates };
          }
        }
        const debitDays = round2(Math.max(0, (Number(numberOfDays) || 0) - punchSkipped * (isHalfDay ? 0.5 : 1)));

        if (leaveTypeId && debitDays > 0) {
          const employeeUserForWallet = await User.findById(request.userId);
          const employeeForWallet = employeeUserForWallet?.employeeId
            ? await Employee.findById(employeeUserForWallet.employeeId)
            : null;
          if (employeeForWallet) {
            await leaveWalletService.debitWallet({
              employeeId: employeeForWallet._id,
              leaveTypeId,
              days: debitDays,
              transactionType: "LEAVE_TAKEN",
              remarks: `Leave request ${request.requestId} approved`,
              requestId: request._id,
              createdBy: req.user.id
            });
          }
        }
      }
    } else if (action === "REJECT") {
      if (!rejectionReason || !rejectionReason.trim()) {
        return res.status(400).json({ success: false, message: "Rejection reason is required" });
      }
      if (isManagerStage) {
        request.managerApproval = {
          status: "REJECTED",
          actedBy: req.user.id,
          actedAt: new Date(),
          remarks: rejectionReason.trim()
        };
      } else if (isFinanceStage) {
        request.financeApproval = {
          status: "REJECTED",
          actedBy: req.user.id,
          actedAt: new Date(),
          remarks: rejectionReason.trim()
        };
      } else {
        request.hrApproval = {
          status: "REJECTED",
          actedBy: req.user.id,
          actedAt: new Date(),
          remarks: rejectionReason.trim()
        };
      }
      request.rejectionReason = rejectionReason.trim();
      request.status = "REJECTED";
      request.currentApprovalStage = "COMPLETED";
      request.approvedBy = req.user.id;
      request.approvedAt = new Date();
    } else {
      return res.status(400).json({ success: false, message: "Invalid action" });
    }

    await request.save();

    // Notify Employee
    const salaryNotification = request.requestType === "SALARY" && action === "APPROVE" && salaryChangeNotification
      ? (() => {
        const change = salaryChangeNotification;
        const label = request.details?.subType === "loan" ? "loan" : "salary advance";
        const changes = [
          `approved amount AED ${Number(change.newAmount || 0).toFixed(2)}`,
          `repayment period ${change.newRepaymentPeriod || "N/A"} month(s)`,
          `deduction starts ${formatPayrollCycle(change.startMonth, change.startYear)}`
        ];
        if (Number(change.previousAmount) !== Number(change.newAmount)) {
          changes.unshift(`amount changed from AED ${Number(change.previousAmount || 0).toFixed(2)} to AED ${Number(change.newAmount || 0).toFixed(2)}`);
        }
        if (change.previousRepaymentPeriod && Number(change.previousRepaymentPeriod) !== Number(change.newRepaymentPeriod)) {
          changes.push(`tenure changed from ${change.previousRepaymentPeriod} to ${change.newRepaymentPeriod} month(s)`);
        }
        return `Your ${label} request (${request.requestId}) was approved by ${req.user.name || "HR/Admin"}: ${changes.join(", ")}.`;
      })()
      : `Your ${request.requestType.toLowerCase()} request (${request.requestId}) has been ${request.status.toLowerCase()}.`;

    createNotification({
      recipient: request.userId,
      title: request.requestType === "SALARY" && action === "APPROVE" ? "Salary request approved" : `Request ${request.status}`,
      message: salaryNotification,
      type: "REQUEST",
      link: "/app/requests"
    }).catch(e => console.error("Notification error:", e));

    // Send email notifications for Salary Advance/Loan requests
    if (request.requestType === "SALARY") {
      const employeeUser = await User.findById(request.userId);
      if (employeeUser) {
        if (action === "APPROVE") {
          sendSalaryAdvanceApprovalEmail(request, employeeUser).catch(e => console.error("Email error:", e));
        } else if (action === "REJECT") {
          sendSalaryAdvanceRejectionEmail(request, employeeUser).catch(e => console.error("Email error:", e));
        }
      }
    }

    const populatedRequest = await Request.findById(request._id)
      .populate("approvedBy", "name role")
      .populate("managerApproval.actedBy", "name role")
      .populate("financeApproval.actedBy", "name role")
      .populate("hrApproval.actedBy", "name role");

    res.json({
      success: true,
      message: `Request ${request.status.toLowerCase()} successfully`,
      data: populatedRequest
    });

    logActivity({
      req,
      action: action === "APPROVE" ? "APPROVE" : "REJECT",
      module: "REQUESTS",
      description: `${request.requestType} request ${request.requestId} ${request.status.toLowerCase()} by ${req.user?.name}`,
      targetId: request._id,
      targetName: request.requestId
    }).catch(() => {});
  } catch (err) {
    // console.error("❌ Update request error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Revokes an already-APPROVED leave request. Unlike a raw `requests.deleteOne`,
// this reverses the two side effects the original approval made (see the LEAVE
// branch of updateRequestStatus above) instead of leaving them dangling:
//   1. Attendance rows the approval marked "On Leave" are cleared back to unmarked,
//      but ONLY if they're still "On Leave" - if something else has since
//      overwritten that day (a biometric sync, a manual correction), it's left
//      alone rather than clobbering newer, real data.
//   2. The leave wallet is credited back the days that were debited, with a
//      LEAVE_REVOKED ledger entry documenting the reversal.
// The Request document itself is soft-revoked (status: "REVOKED", revokedBy/At/
// Reason set) rather than deleted, so the full approval history stays intact and
// auditable.
export const revokeLeave = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: "A reason is required to revoke an approved leave." });
    }

    if (!isHrApprover(req.user)) {
      return res.status(403).json({ success: false, message: "Only HR/Admin can revoke an approved leave." });
    }

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    if (request.requestType !== "LEAVE") {
      return res.status(400).json({ success: false, message: "Only leave requests can be revoked." });
    }

    if (request.status !== "APPROVED") {
      return res.status(400).json({ success: false, message: `Cannot revoke a request with status ${request.status} - only an APPROVED leave can be revoked.` });
    }

    const { fromDate, toDate, leaveTypeId, numberOfDays } = request.details || {};

    // employeeId can be a stale/orphaned link (e.g. the Employee doc it points to was
    // deleted and recreated with a new _id) - falling back to email ONLY when employeeId
    // was never set means a stale-but-present id silently short-circuits this to null,
    // which then skips the whole attendance-clearing block below with no error at all
    // (confirmed: this is exactly what happened for R175 - revoke reported success and
    // flipped the request to REVOKED, but never touched a single stale "On Leave"
    // Attendance doc). Always fall back to email whenever the id lookup comes up empty,
    // not only when the field itself was unset - matches the resolution pattern already
    // used in getEmployeeRequests.
    const employeeUser = await User.findById(request.userId);
    let employee = employeeUser?.employeeId ? await Employee.findById(employeeUser.employeeId) : null;
    if (!employee && employeeUser?.email) {
      employee = await Employee.findOne({ email: { $regex: new RegExp(`^${employeeUser.email}$`, "i") } });
    }

    let attendanceCleared = 0;
    if (employee && fromDate && toDate) {
      const start = new Date(fromDate);
      const end = new Date(toDate);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        const cleared = await Attendance.findOneAndDelete({
          employee: employee._id,
          date: dateStr,
          status: "On Leave"
        });
        if (cleared) attendanceCleared++;
      }
    }

    let walletCredited = false;
    // Mirror of the approval debit: punched (worked) days were never debited.
    const creditDays = round2(Math.max(0, (Number(numberOfDays) || 0)
      - ((request.details?.punchSkippedDates || []).length) * (request.details?.isHalfDay ? 0.5 : 1)));
    if (employee && leaveTypeId && creditDays > 0) {
      await leaveWalletService.creditWallet({
        employeeId: employee._id,
        leaveTypeId,
        days: creditDays,
        transactionType: "LEAVE_REVOKED",
        remarks: `Leave request ${request.requestId} revoked: ${reason.trim()}`,
        requestId: request._id,
        createdBy: req.user.id
      });
      walletCredited = true;
    }

    request.status = "REVOKED";
    request.revokedBy = req.user.id;
    request.revokedAt = new Date();
    request.revokedReason = reason.trim();
    await request.save();

    try {
      await createNotification({
        recipient: request.userId,
        title: "Approved leave revoked",
        message: `Your approved leave request ${request.requestId} has been revoked by HR: ${reason.trim()}`,
        type: "REQUEST",
        link: "/app/requests"
      });
    } catch (notifErr) {
      console.error("Failed to notify employee of leave revocation:", notifErr);
    }

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name email department avatar role")
      .populate("revokedBy", "name role");

    res.json({
      success: true,
      message: "Leave revoked",
      attendanceCleared,
      walletCredited,
      data: populatedRequest
    });

    logActivity({
      req,
      action: "UPDATE",
      module: "REQUESTS",
      description: `Leave request ${request.requestId} revoked by ${req.user?.name}: ${reason.trim()}`,
      targetId: request._id,
      targetName: request.requestId
    }).catch(() => {});
  } catch (err) {
    console.error("Revoke leave error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Admin-only: record a loan/salary-advance that predates this HRMS (e.g. onboarding an
// existing company). Unlike createRequest, this writes the Request directly at
// status:"APPROVED" with all three approval stages "SKIPPED" (not fabricated-APPROVED
// with today's date and a real approver's name, since no such approval ever happened
// for a loan taken before the system existed) and carries details.originDate, the one
// piece of information nothing else in this schema captures.
export const createExistingLoanForEmployee = async (req, res) => {
  try {
    const canCreate = req.user.role === "Admin"
      || req.user.permissions?.includes("ALL")
      || req.user.permissions?.includes("APPROVE_REQUESTS");

    if (!canCreate) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: Insufficient Permissions"
      });
    }

    const { employeeId } = req.params;
    const {
      subType,
      amount,
      monthlyRepaymentAmount,
      repaymentPeriod,
      totalRepaymentAmount,
      alreadyRepaid,
      originDate,
      deductionStartMonth,
      deductionStartYear,
      reason
    } = req.body;

    if (!["loan", "salary_advance"].includes(subType)) {
      return res.status(400).json({ success: false, message: "subType must be 'loan' or 'salary_advance'." });
    }
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: "amount is required and must be greater than 0." });
    }
    if (!monthlyRepaymentAmount || monthlyRepaymentAmount <= 0) {
      return res.status(400).json({ success: false, message: "monthlyRepaymentAmount is required and must be greater than 0." });
    }
    if (!repaymentPeriod || repaymentPeriod <= 0) {
      return res.status(400).json({ success: false, message: "repaymentPeriod is required and must be greater than 0." });
    }
    if (!originDate) {
      return res.status(400).json({ success: false, message: "originDate is required." });
    }

    // Resolve Employee -> User the same way getEmployeeRequests does (direct link, then email fallback)
    let user = await User.findOne({ employeeId });
    if (!user) {
      const employee = await Employee.findById(employeeId);
      if (employee?.email) {
        user = await User.findOne({ email: { $regex: new RegExp(`^${employee.email}$`, "i") } });
      }
    }
    if (!user) {
      return res.status(404).json({ success: false, message: "No user account linked to this employee" });
    }

    const requestId = await generateRequestId();
    const now = new Date();
    const onboardedBy = req.user.name || req.user.email || "Admin";
    const skipRemark = `Pre-existing loan onboarded by ${onboardedBy} on ${now.toDateString()} - no approval workflow applies, loan predates this system.`;

    const totalPayable = totalRepaymentAmount || amount;
    const netAlreadyRepaid = Number(alreadyRepaid) > 0 ? Number(alreadyRepaid) : 0;
    const remainingAfter = Math.max(0, totalPayable - netAlreadyRepaid);
    const isFullyPaid = netAlreadyRepaid > 0 && remainingAfter <= 0;

    // Matches the exact shape updateSalaryRepaymentSchedule's EXTRA_PAYMENT action writes
    // (remainingBalanceAfter/recordedBy/recordedByName/recordedAt) - the Loans tab UI reads
    // those specific field names when rendering "EXTRA PAYMENT HISTORY".
    const request = await Request.create({
      userId: user._id,
      requestId,
      requestType: "SALARY",
      currentApprovalStage: "COMPLETED",
      managerApproval: { status: "SKIPPED" },
      financeApproval: { status: "SKIPPED", remarks: skipRemark },
      hrApproval: { status: "SKIPPED", remarks: skipRemark },
      status: isFullyPaid ? "COMPLETED" : "APPROVED",
      isFullyPaid,
      details: {
        subType,
        amount,
        monthlyRepaymentAmount,
        repaymentPeriod,
        totalRepaymentAmount: totalPayable,
        deductionStartMonth,
        deductionStartYear,
        isPreExisting: true,
        originDate,
        extraPayments: netAlreadyRepaid > 0 ? [{
          amount: netAlreadyRepaid,
          reason: reason || "Balance already repaid before HRMS onboarding",
          remainingBalanceAfter: remainingAfter,
          recordedBy: req.user._id,
          recordedByName: onboardedBy,
          recordedAt: now
        }] : []
      },
      payrollDeductions: []
    });

    res.status(201).json({ success: true, data: request });
  } catch (error) {
    console.error("[requestController] createExistingLoanForEmployee failed:", error);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const updateSalaryRepaymentSchedule = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { action, month, year, reason = "", monthlyRepaymentAmount, extraPaymentAmount } = req.body;

    const canManageSchedule = req.user.role === "Admin"
      || req.user.permissions?.includes("ALL")
      || req.user.permissions?.includes("APPROVE_REQUESTS");

    if (!canManageSchedule) {
      return res.status(403).json({
        success: false,
        message: "Only HR/Admin can update repayment schedules."
      });
    }

    if (!["SKIP_MONTH", "ADJUST", "EXTRA_PAYMENT", "DELETE_EXTRA_PAYMENT"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Invalid repayment schedule action."
      });
    }

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found"
      });
    }

    if (request.requestType !== "SALARY") {
      return res.status(400).json({
        success: false,
        message: "Only loan and salary advance requests support repayment scheduling."
      });
    }

    // Deleting an extra payment must work on a COMPLETED (fully repaid) loan too - the
    // delete is what reopens it - so it is handled BEFORE the approved-only and
    // isFullyPaid guards below, which apply to the other actions.
    if (action === "DELETE_EXTRA_PAYMENT") {
      const { extraPaymentRecordedAt, extraPaymentIndex } = req.body;
      if (!["APPROVED", "COMPLETED"].includes(request.status)) {
        return res.status(400).json({ success: false, message: "Extra payments can only be deleted on approved or completed loans." });
      }
      if (!reason || !reason.trim()) {
        return res.status(400).json({ success: false, message: "A reason is required to delete an extra payment." });
      }

      const details = request.details || {};
      const extras = Array.isArray(details.extraPayments) ? [...details.extraPayments] : [];
      // Entries carry no _id (details is Mixed) - match on the exact recordedAt, falling
      // back to the list index for any entry that lacks a timestamp.
      let idx = -1;
      if (extraPaymentRecordedAt) {
        const target = new Date(extraPaymentRecordedAt).getTime();
        idx = extras.findIndex((e) => e.recordedAt && new Date(e.recordedAt).getTime() === target);
      } else if (Number.isInteger(Number(extraPaymentIndex))) {
        idx = Number(extraPaymentIndex);
      }
      if (idx < 0 || idx >= extras.length) {
        return res.status(404).json({ success: false, message: "Extra payment entry not found." });
      }
      // The onboarding "already repaid" opening entry is written at loan creation (same
      // timestamp as the request itself) - the user-supplied reason can be anything, so
      // identify it by position + creation time rather than by its text.
      const isOpeningEntry = details.isPreExisting
        && idx === 0
        && extras[idx]?.recordedAt
        && Math.abs(new Date(extras[idx].recordedAt) - new Date(request.createdAt)) < 60 * 1000;
      if (isOpeningEntry) {
        return res.status(400).json({ success: false, message: "The opening 'already repaid' entry of an existing loan cannot be deleted here." });
      }

      const [removed] = extras.splice(idx, 1);
      const deletedEntry = {
        ...removed,
        deletedBy: req.user._id,
        deletedByName: req.user.name || "",
        deletedAt: new Date(),
        deleteReason: reason.trim()
      };

      // Recompute everything derived from the extra-payment list.
      const totalPayable = Number(details.totalRepaymentAmount) || Number(details.amount) || 0;
      const existingDeductions = Array.isArray(request.payrollDeductions) ? request.payrollDeductions : [];
      const payrollPaid = existingDeductions.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      let running = totalPayable - payrollPaid;
      const rebuilt = extras
        .slice()
        .sort((a, b) => new Date(a.recordedAt || 0) - new Date(b.recordedAt || 0))
        .map((e) => {
          running = Math.max(0, running - (Number(e.amount) || 0));
          return { ...e, remainingBalanceAfter: running };
        });
      const remainingAfter = Math.max(0, totalPayable - payrollPaid - rebuilt.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));
      const monthlyRepayment = Number(details.monthlyRepaymentAmount) || 0;
      const additionalMonths = (remainingAfter > 0 && monthlyRepayment > 0) ? Math.ceil(remainingAfter / monthlyRepayment) : 0;

      request.details = {
        ...details,
        extraPayments: rebuilt,
        deletedExtraPayments: [...(Array.isArray(details.deletedExtraPayments) ? details.deletedExtraPayments : []), deletedEntry],
        repaymentPeriod: existingDeductions.length + additionalMonths
      };

      if (remainingAfter > 0.01 && (request.isFullyPaid || request.status === "COMPLETED")) {
        request.isFullyPaid = false;
        request.status = "APPROVED";
      }

      await request.save();

      logActivity({
        req,
        action: "DELETE",
        module: "REQUESTS",
        description: `Deleted extra payment of ${removed.amount} AED on loan ${request.requestId}: ${reason.trim()}`,
        targetId: request._id,
        targetName: request.requestId,
        metadata: { deletedEntry, remainingAfter }
      });

      createNotification({
        recipient: request.userId,
        title: "Extra loan payment removed",
        message: `An extra payment of ${removed.amount} AED recorded against your loan ${request.requestId} was removed: ${reason.trim()}`,
        type: "REQUEST",
        link: "/app/requests"
      }).catch((error) => console.error("Notification error:", error));

      const populatedAfterDelete = await Request.findById(request._id)
        .populate("approvedBy", "name role")
        .populate("managerApproval.actedBy", "name role")
        .populate("financeApproval.actedBy", "name role")
        .populate("hrApproval.actedBy", "name role");

      return res.status(200).json({
        success: true,
        message: `Extra payment of ${removed.amount} AED deleted. Remaining balance: ${remainingAfter.toFixed(2)} AED.`,
        data: populatedAfterDelete
      });
    }

    if (request.status !== "APPROVED") {
      return res.status(400).json({
        success: false,
        message: "Repayment schedule can only be updated for approved requests."
      });
    }

    if (request.isFullyPaid) {
      return res.status(400).json({
        success: false,
        message: "This request is already fully repaid."
      });
    }

    if (action === "ADJUST") {
      const requestSubType = request.details?.subType || request.subType;
      if (requestSubType !== "loan") {
        return res.status(400).json({
          success: false,
          message: "Only loans support a monthly-repayment-amount adjustment."
        });
      }

      const newMonthlyRepaymentAmount = Number(monthlyRepaymentAmount);
      if (!(newMonthlyRepaymentAmount > 0)) {
        return res.status(400).json({
          success: false,
          message: "A valid new monthly repayment amount is required."
        });
      }

      if (!reason || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: "A reason is required to adjust a loan."
        });
      }

      const details = request.details || {};
      const totalPayable = Number(details.totalRepaymentAmount) || Number(details.amount) || 0;
      const existingDeductions = Array.isArray(request.payrollDeductions) ? request.payrollDeductions : [];
      const alreadyPaid = existingDeductions.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      const remainingBalance = Math.max(0, totalPayable - alreadyPaid);

      // repaymentPeriod is the loan's total duration (already-deducted months + however
      // many more the new monthly amount takes to clear the remaining balance) - not just
      // the months left, so it stays comparable to the value stored at original approval
      // (see Item D / the HR-final-approval SALARY branch above, which computes it the
      // same way: Math.ceil(total / monthly)).
      const additionalMonths = remainingBalance > 0 ? Math.ceil(remainingBalance / newMonthlyRepaymentAmount) : 0;
      const newRepaymentPeriod = existingDeductions.length + additionalMonths;

      const adjustmentEntry = {
        previousMonthlyRepaymentAmount: details.monthlyRepaymentAmount ?? null,
        newMonthlyRepaymentAmount,
        previousRepaymentPeriod: details.repaymentPeriod ?? null,
        newRepaymentPeriod,
        remainingBalanceAtAdjustment: remainingBalance,
        reason: reason.trim(),
        adjustedBy: req.user._id,
        // adjustmentHistory lives inside `details`, a Mixed field Mongoose can't ref-populate
        // at read time the way managerApproval.actedBy etc. are - snapshot the name directly
        // so the approval modal's audit trail can show "by whom" without an extra lookup.
        adjustedByName: req.user.name || "",
        adjustedAt: new Date()
      };

      request.details = {
        ...details,
        monthlyRepaymentAmount: newMonthlyRepaymentAmount,
        repaymentPeriod: newRepaymentPeriod,
        adjustmentHistory: [...(details.adjustmentHistory || []), adjustmentEntry]
      };

      await request.save();

      createNotification({
        recipient: request.userId,
        title: "Loan repayment adjusted",
        message: `Your loan ${request.requestId}'s monthly repayment was adjusted to ${newMonthlyRepaymentAmount} AED: ${reason.trim()}`,
        type: "REQUEST",
        link: "/app/requests"
      }).catch((error) => console.error("Notification error:", error));

      const populatedForAdjust = await Request.findById(request._id)
        .populate("approvedBy", "name role")
        .populate("managerApproval.actedBy", "name role")
        .populate("financeApproval.actedBy", "name role")
        .populate("hrApproval.actedBy", "name role");

      return res.status(200).json({
        success: true,
        message: `Monthly repayment adjusted to ${newMonthlyRepaymentAmount} AED.`,
        data: populatedForAdjust
      });
    }

    if (action === "EXTRA_PAYMENT") {
      const requestSubType = request.details?.subType || request.subType;
      if (requestSubType !== "loan") {
        return res.status(400).json({
          success: false,
          message: "Only loans support recording an extra payment."
        });
      }

      const amount = Number(extraPaymentAmount);
      if (!(amount > 0)) {
        return res.status(400).json({
          success: false,
          message: "A valid extra payment amount is required."
        });
      }

      if (!reason || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: "A reason is required to record an extra payment."
        });
      }

      const details = request.details || {};
      const totalPayable = Number(details.totalRepaymentAmount) || Number(details.amount) || 0;
      const existingDeductions = Array.isArray(request.payrollDeductions) ? request.payrollDeductions : [];
      const payrollPaid = existingDeductions.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      // Kept as a SEPARATE array from payrollDeductions (not appended to it) - the
      // monthly EMI job (payrollController.js generatePayroll) dedupes payrollDeductions
      // entries by month/year to decide whether that cycle's regular EMI was already
      // taken. Pushing an extra payment in there would make the job think the current
      // month's real EMI was already deducted and silently skip it - an extra payment
      // should be additive to the schedule, not a substitute for it.
      const existingExtraPayments = Array.isArray(details.extraPayments) ? details.extraPayments : [];
      const extraPaidSoFar = existingExtraPayments.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const remainingBefore = Math.max(0, totalPayable - payrollPaid - extraPaidSoFar);

      if (amount > remainingBefore + 0.01) {
        return res.status(400).json({
          success: false,
          message: `Extra payment (${amount} AED) cannot exceed the remaining balance (${remainingBefore.toFixed(2)} AED).`
        });
      }

      const remainingAfter = Math.max(0, remainingBefore - amount);
      const monthlyRepayment = Number(details.monthlyRepaymentAmount) || 0;
      const additionalMonths = (remainingAfter > 0 && monthlyRepayment > 0) ? Math.ceil(remainingAfter / monthlyRepayment) : 0;
      const newRepaymentPeriod = existingDeductions.length + additionalMonths;

      const extraPaymentEntry = {
        amount,
        reason: reason.trim(),
        remainingBalanceAfter: remainingAfter,
        recordedBy: req.user._id,
        recordedByName: req.user.name || "",
        recordedAt: new Date()
      };

      request.details = {
        ...details,
        extraPayments: [...existingExtraPayments, extraPaymentEntry],
        repaymentPeriod: newRepaymentPeriod
      };

      if (remainingAfter <= 0) {
        request.isFullyPaid = true;
        request.status = "COMPLETED";
      }

      await request.save();

      logActivity({
        req,
        action: "CREATE",
        module: "REQUESTS",
        description: `Recorded extra payment of ${amount} AED on loan ${request.requestId}: ${reason.trim()}`,
        targetId: request._id,
        targetName: request.requestId,
        metadata: { extraPaymentEntry, remainingAfter }
      });

      createNotification({
        recipient: request.userId,
        title: "Extra loan payment recorded",
        message: `An extra payment of ${amount} AED was recorded against your loan ${request.requestId}: ${reason.trim()}${remainingAfter <= 0 ? " — loan fully repaid." : ""}`,
        type: "REQUEST",
        link: "/app/requests"
      }).catch((error) => console.error("Notification error:", error));

      const populatedForExtraPayment = await Request.findById(request._id)
        .populate("approvedBy", "name role")
        .populate("managerApproval.actedBy", "name role")
        .populate("financeApproval.actedBy", "name role")
        .populate("hrApproval.actedBy", "name role");

      return res.status(200).json({
        success: true,
        message: remainingAfter <= 0
          ? `Extra payment of ${amount} AED recorded — loan fully repaid.`
          : `Extra payment of ${amount} AED recorded. Remaining balance: ${remainingAfter.toFixed(2)} AED.`,
        data: populatedForExtraPayment
      });
    }

    const cycle = parsePayrollCycle(month, year);
    if (!cycle) {
      return res.status(400).json({
        success: false,
        message: "A valid payroll month and year are required."
      });
    }

    const existingDeductions = Array.isArray(request.payrollDeductions) ? request.payrollDeductions : [];
    const alreadyDeducted = existingDeductions.some((entry) =>
      Number(entry.month) === cycle.month && Number(entry.year) === cycle.year
    );

    if (alreadyDeducted) {
      return res.status(400).json({
        success: false,
        message: "This payroll cycle was already deducted and cannot be skipped."
      });
    }

    const details = request.details || {};
    const scheduleOverrides = getScheduleOverrides(details);
    const alreadySkipped = scheduleOverrides.some((entry) =>
      entry?.action === "SKIP"
      && Number(entry.month) === cycle.month
      && Number(entry.year) === cycle.year
    );

    if (alreadySkipped) {
      return res.status(400).json({
        success: false,
        message: "A skip is already scheduled for this payroll cycle."
      });
    }

    request.details = {
      ...details,
      repaymentScheduleOverrides: [
        ...scheduleOverrides,
        {
          action: "SKIP",
          month: cycle.month,
          year: cycle.year,
          reason: reason.trim(),
          addedBy: req.user._id,
          addedAt: new Date()
        }
      ]
    };

    await request.save();

    createNotification({
      recipient: request.userId,
      title: "Loan deduction rescheduled",
      message: `A repayment skip was added for ${String(cycle.month).padStart(2, "0")}/${cycle.year} on request ${request.requestId}. Deductions will resume automatically after that cycle.`,
      type: "REQUEST",
      link: "/app/requests"
    }).catch((error) => console.error("Notification error:", error));

    const populatedRequest = await Request.findById(request._id)
      .populate("approvedBy", "name role")
      .populate("managerApproval.actedBy", "name role")
      .populate("financeApproval.actedBy", "name role")
      .populate("hrApproval.actedBy", "name role");

    return res.status(200).json({
      success: true,
      message: `Repayment skip added for ${String(cycle.month).padStart(2, "0")}/${cycle.year}.`,
      data: populatedRequest
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update repayment schedule"
    });
  }
};

// ✅ NEW: Approve Document Request with file upload
export const approveDocumentRequest = async (req, res) => {
  try {
    const { requestId } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Document file is required"
      });
    }

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found"
      });
    }

    if (request.requestType !== "DOCUMENT") {
      return res.status(400).json({
        success: false,
        message: "This endpoint is only for document requests"
      });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Request already processed"
      });
    }

    const storedFile = await storeUploadedFile({
      file: req.file,
      folder: "document-requests",
      preferS3: true
    });

    request.status = "COMPLETED";
    request.currentApprovalStage = "COMPLETED";
    request.uploadedDocument = storedFile.filePath;
    request.uploadedDocumentUrl = storedFile.fileUrl;
    request.uploadedDocumentStorage = storedFile.storage;
    request.uploadedAt = new Date();
    request.actionBy = req.user.id;
    request.actionDate = new Date();
    request.approvedBy = req.user.id;
    request.approvedAt = new Date();
    request.hrApproval = {
      status: "APPROVED",
      actedBy: req.user.id,
      actedAt: new Date(),
      remarks: req.body.remarks || ""
    };

    await request.save();

    // Notify Employee
    createNotification({
      recipient: request.userId,
      title: `Request Completed`,
      message: `Your document request (${request.requestId}) has been completed and the document is ready.`,
      type: "REQUEST",
      link: "/app/requests"
    }).catch(e => console.error("Notification error:", e));

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name")
      .populate("approvedBy", "name role")
      .populate("actionBy", "name role");

    res.json({
      success: true,
      message: "Document request approved and document uploaded successfully",
      data: populatedRequest
    });
  } catch (err) {
    // console.error("❌ Approve document request error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to approve document request"
    });
  }
};

// ✅ NEW: Reject Document Request
export const rejectDocumentRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { rejectionReason } = req.body;

    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required"
      });
    }

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found"
      });
    }

    if (request.requestType !== "DOCUMENT") {
      return res.status(400).json({
        success: false,
        message: "This endpoint is only for document requests"
      });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Request already processed"
      });
    }

    request.status = "REJECTED";
    request.currentApprovalStage = "COMPLETED";
    request.rejectionReason = rejectionReason.trim();
    request.actionBy = req.user.id;
    request.actionDate = new Date();
    request.approvedBy = req.user.id;
    request.approvedAt = new Date();
    request.hrApproval = {
      status: "REJECTED",
      actedBy: req.user.id,
      actedAt: new Date(),
      remarks: rejectionReason.trim()
    };

    await request.save();

    // Notify Employee
    createNotification({
      recipient: request.userId,
      title: `Request Rejected`,
      message: `Your document request (${request.requestId}) has been rejected.`,
      type: "REQUEST",
      link: "/app/requests"
    }).catch(e => console.error("Notification error:", e));

    const populatedRequest = await Request.findById(request._id)
      .populate("userId", "name")
      .populate("approvedBy", "name role")
      .populate("actionBy", "name role");

    res.json({
      success: true,
      message: "Document request rejected successfully",
      data: populatedRequest
    });
  } catch (err) {
    // console.error("❌ Reject document request error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to reject document request"
    });
  }
};

// ✅ NEW: Download Document
export const downloadDocument = async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found"
      });
    }

    if (!request.uploadedDocument) {
      return res.status(404).json({
        success: false,
        message: "No document available for download"
      });
    }

    // Check if file exists
    if (request.uploadedDocumentStorage === "LOCAL" && !fs.existsSync(request.uploadedDocument)) {
      return res.status(404).json({
        success: false,
        message: "Document file not found on server"
      });
    }

    if (request.uploadedDocumentStorage === "S3") {
      const exists = await s3ObjectExists(request.uploadedDocument);
      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "The document file no longer exists. It may have been deleted or moved. Please contact HR to re-upload the document."
        });
      }
      return res.redirect(await getSignedFileUrl({
        filePath: request.uploadedDocument,
        fileUrl: request.uploadedDocumentUrl,
        storage: request.uploadedDocumentStorage
      }));
    }

    // Get file extension and set appropriate content type
    const fileExt = path.extname(request.uploadedDocument).toLowerCase();
    let contentType = 'application/octet-stream';

    if (fileExt === '.pdf') {
      contentType = 'application/pdf';
    } else if (fileExt === '.jpg' || fileExt === '.jpeg') {
      contentType = 'image/jpeg';
    } else if (fileExt === '.png') {
      contentType = 'image/png';
    }

    // Set headers for file download
    const fileName = `document-${request.requestId}${fileExt}`;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    // Stream the file
    const fileStream = fs.createReadStream(request.uploadedDocument);
    fileStream.pipe(res);
  } catch (err) {
    // console.error("❌ Download document error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to download document"
    });
  }
};

// Sick-leave medical document upload already writes details.medicalDocumentPath/
// medicalDocumentUrl/medicalDocumentStorage/hasMedicalDocument at request-creation
// time, but nothing previously read them back - modeled on downloadDocument above,
// but with an EXPLICIT ownership/approver check that downloadDocument itself lacks
// (a gap not worth copying here given a medical document is more sensitive).
export const getMedicalDocumentUrl = async (req, res) => {
  try {
    const { requestId } = req.params;
    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    const isOwner = request.userId?.toString() === (req.user._id || req.user.id)?.toString();
    const canView = isOwner
      || isHrApprover(req.user)
      || await isManagerApprover(req.user, request)
      || await isFinanceApprover(req.user, request);

    if (!canView) {
      return res.status(403).json({ success: false, message: "You do not have access to this document." });
    }

    if (!request.details?.hasMedicalDocument || !request.details?.medicalDocumentPath) {
      return res.status(404).json({ success: false, message: "No medical document available for this request." });
    }

    const url = await getSignedFileUrl({
      filePath: request.details.medicalDocumentPath,
      fileUrl: request.details.medicalDocumentUrl,
      storage: request.details.medicalDocumentStorage
    });

    res.json({ success: true, url });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to load medical document" });
  }
};

// ✅ NEW: Get requests for a specific employee
export const getEmployeeRequests = async (req, res) => {
  try {
    const { employeeId } = req.params;
    console.log(`[getEmployeeRequests] Fetching for Employee ID: ${employeeId}`);

    // Access Control: Allow if Self OR has Permission OR is the employee's designated
    // manager (view-only, restricted to LEAVE/SALARY below - see isAssignedManager).
    let isSelf = req.user.employeeId && req.user.employeeId.toString() === employeeId;
    let targetEmployeeForScope = null;

    // Fallback: If ID link is missing, verify identity via Email
    if (!isSelf) {
      targetEmployeeForScope = await Employee.findById(employeeId);
      if (targetEmployeeForScope && targetEmployeeForScope.email && req.user.email) {
        if (targetEmployeeForScope.email.trim().toLowerCase() === req.user.email.trim().toLowerCase()) {
          isSelf = true;
        }
      }
    }

    const canManage = req.user.role === 'Admin' || (req.user.permissions && req.user.permissions.includes("MANAGE_EMPLOYEES"));
    const isAssignedManager = !isSelf && !canManage
      && targetEmployeeForScope
      && isManagerOfEmployee(req.user, targetEmployeeForScope);

    if (!isSelf && !canManage && !isAssignedManager) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: You can only view your own requests."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      console.warn(`[getEmployeeRequests] Invalid Employee ID format: ${employeeId}`);
      return res.status(400).json({ success: false, message: "Invalid Employee ID format" });
    }

    // 1. Try to find User via explicit employeeId link
    let user = await User.findOne({ employeeId });
    console.log(`[getEmployeeRequests] User via direct link: ${user ? user._id : 'Not Found'}`);

    // 2. Fallback: If no direct link, find Employee by ID -> User by Email
    if (!user) {
      const employee = await Employee.findById(employeeId);
      if (employee) {
        console.log(`[getEmployeeRequests] Found Employee: ${employee.email}`);
        if (employee.email) {
          // Case-insensitive email lookup
          user = await User.findOne({
            email: { $regex: new RegExp(`^${employee.email}$`, 'i') }
          });
          console.log(`[getEmployeeRequests] User via Email Link: ${user ? user._id : 'Not Found'}`);
        }
      } else {
        console.log(`[getEmployeeRequests] Employee not found in DB`);
      }
    }

    if (!user) {
      // If still no user, we can't find requests because they are keyed by User ID
      console.warn(`[getEmployeeRequests] No User account found for this employee.`);
      return res.status(200).json({
        success: true,
        data: [] // Return empty array instead of 404 to gracefully handle no-user scenarios
      });
    }

    const { type, status } = req.query;

    const query = { userId: user._id };
    if (isAssignedManager) {
      // Manager access here is view-only and intentionally scoped to leave/loan data
      // only - not a free pass to page through a direct report's other request types
      // (documents, resignations, warnings, etc) via this same generic endpoint.
      query.requestType = type && ["LEAVE", "SALARY"].includes(type) ? type : { $in: ["LEAVE", "SALARY"] };
    } else if (type) {
      query.requestType = type;
    }

    if (status) {
      if (status.includes(',')) {
        query.status = { $in: status.split(',') };
      } else {
        query.status = status;
      }
    }

    let requests = await Request.find(query)
      .populate("approvedBy", "name role")
      .populate("withdrawnBy", "name")
      .populate("managerApproval.actedBy", "name role")
      .populate("financeApproval.actedBy", "name role")
      .populate("hrApproval.actedBy", "name role")
      .sort({ submittedAt: -1 });

    // Pre-existing loans (added via Add Existing Loan, details.isPreExisting) predate
    // this system and skip the normal approval workflow entirely - a Manager viewing
    // via the assigned-manager scope never approved it and has no context for it, so
    // hide it from that view specifically. Self, Admin, and full-permission (HR/Finance)
    // views are untouched - only the Manager-scoped read filters these out.
    if (isAssignedManager) {
      requests = requests.filter((r) => !r.details?.isPreExisting);
    }

    console.log(`[getEmployeeRequests] Found ${requests.length} requests`);

    res.status(200).json({
      success: true,
      data: requests
    });
  } catch (error) {
    console.error("Get employee requests error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch employee requests"
    });
  }
};

/**
 * GET /api/requests/leave-summary
 * Returns leave type breakdown for current user (or admin can query any userId)
 */
export const getLeaveSummary = async (req, res) => {
  try {
    const { userId: queryUserId, employeeId, year, month } = req.query;

    let targetUserId = req.user._id;

    if (employeeId) {
      const targetEmployee = await Employee.findById(employeeId);
      if (!targetEmployee) {
        return res.status(404).json({ success: false, message: "Employee not found" });
      }

      const isSelf = req.user.employeeId && req.user.employeeId.toString() === targetEmployee._id.toString();
      const canViewAll = isHrApprover(req.user);
      const isAssignedManager = targetEmployee.designatedManager && (
        targetEmployee.designatedManager.toString() === req.user._id.toString()
        || (req.user.employeeId && targetEmployee.designatedManager.toString() === req.user.employeeId.toString())
      );

      if (!isSelf && !canViewAll && !isAssignedManager) {
        return res.status(403).json({ success: false, message: "You do not have access to this leave summary" });
      }

      const targetUser = await User.findOne({
        $or: [
          { employeeId: targetEmployee._id },
          { email: { $regex: new RegExp(`^${escapeRegex(targetEmployee.email)}$`, "i") } }
        ]
      }).select("_id");

      targetUserId = targetUser?._id || null;
    } else if (queryUserId && isHrApprover(req.user)) {
      targetUserId = queryUserId;
    }

    if (!targetUserId) {
      return res.json({
        success: true,
        data: [],
        totals: {
          approvedDays: 0,
          pendingRequests: 0
        },
        totalDays: 0,
        totalRequests: 0
      });
    }

    // COMPLETED is a finished approved leave too - leaving it out under-counted.
    const matchQuery = {
      userId: targetUserId,
      requestType: "LEAVE",
      status: { $in: ["APPROVED", "COMPLETED"] }
    };

    // Filter by year, and optionally by a specific month within that year - by the LEAVE
    // dates, not by when the request happened to be submitted. A leave counts in a period
    // when its [from, to] range overlaps it, so a leave crossing a year or month boundary
    // (e.g. 30 Dec - 2 Jan) shows in both periods with only its own days in each.
    const period = getLeavePeriod(year, month);

    const leaveRequestsAll = await Request.find(matchQuery);
    const leaveRequests = [];
    for (const r of leaveRequestsAll) {
      const days = getLeaveDaysInPeriod(r.details || {}, period);
      if (days !== null) leaveRequests.push({ request: r, days });
    }

    // Every year an approved leave touches, so the UI can offer future years too (a leave
    // booked for next January was unreachable while the year list stopped at this year).
    const availableYears = [...new Set(leaveRequestsAll.flatMap((r) => getLeaveYears(r.details || {})))]
      .sort((a, b) => b - a);

    const pendingRequests = await Request.countDocuments({
      userId: targetUserId,
      requestType: "LEAVE",
      status: { $in: ["PENDING", "MANAGER_APPROVED"] }
    });

    // Aggregate by leave type
    const summary = {};
    let totalDays = 0;

    for (const { request: req, days } of leaveRequests) {
      const details = req.details || {};
      const leaveType = details.leaveType || details.leaveTypeId || "Other";

      if (!summary[leaveType]) {
        summary[leaveType] = { type: leaveType, count: 0, totalDays: 0 };
      }
      summary[leaveType].count += 1;
      summary[leaveType].totalDays = round2(summary[leaveType].totalDays + days);
      totalDays = round2(totalDays + days);
    }

    // Previously bucketed into hardcoded sick/casual/annual/unpaid tiles via substring
    // matching on the leave type name - any Leave Type Master whose name didn't
    // literally contain one of those 4 words (e.g. "Maternity Leave") silently fell
    // through: its days counted toward approvedDays but never appeared in any tile.
    // `data` (below) already breaks totals down per actual leave type correctly and is
    // the source of truth for the type breakdown - `totals` now only carries the two
    // aggregates that never depended on name-matching.
    const totals = { approvedDays: totalDays, pendingRequests };

    // Itemized approved leave records - the type-breakdown tiles above only ever
    // showed aggregate counts, so seeing the actual dates/reason for a specific
    // leave meant going to Request History, which caps at the latest 10 requests
    // across ALL request types (not scoped to this employee's leave alone) - a
    // long-tenured employee's older leaves fell off that list entirely. This
    // reuses the same `leaveRequests` already fetched above for the aggregate,
    // just also returns the per-request detail, newest first.
    const records = leaveRequests
      .map(({ request: r, days }) => ({
        _id: r._id,
        daysInPeriod: days,
        leaveType: r.details?.leaveType || r.details?.leaveTypeId || "Other",
        fromDate: r.details?.fromDate || null,
        toDate: r.details?.toDate || null,
        numberOfDays: round2(parseFloat(r.details?.numberOfDays || 1)),
        isHalfDay: !!r.details?.isHalfDay,
        isPaid: r.details?.isPaid !== false,
        reason: r.details?.reason || "",
        status: r.status,
        createdAt: r.createdAt
      }))
      .sort((a, b) => new Date(b.fromDate || b.createdAt) - new Date(a.fromDate || a.createdAt));

    res.json({
      success: true,
      data: Object.values(summary),
      records,
      totals,
      totalDays,
      totalRequests: leaveRequests.length,
      availableYears
    });
  } catch (error) {
    console.error("Get leave summary error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch leave summary" });
  }
};
