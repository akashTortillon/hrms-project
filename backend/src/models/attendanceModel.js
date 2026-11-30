import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },

    date: {
      type: String, // YYYY-MM-DD
      required: true
    },

    shift: {
      type: String,
      default: "Day Shift"
    },

    checkIn: {
      type: String, // "08:45"
      default: null
    },

    checkOut: {
      type: String, // "17:30"
      default: null
    },

    // True when this shift's check-out happened on the calendar day AFTER `date`
    // (shifts that run past midnight), so the table can flag e.g. "01:18 Next day".
    checkOutNextDay: {
      type: Boolean,
      default: false
    },

    workHours: {
      type: String, // "8h 45m"
      default: null
    },

    status: {
      type: String,
      enum: ["Present", "Late", "Absent", "On Leave", "Incomplete"],
      default: "Absent"
    },

    lateTier: {
      type: Number,
      default: 0 // 0=None/OnTime, 1=Tier1, 2=Tier2, 3=Tier3(Max)
    },

    // WhatsApp "you were late" message (services/lateAlertService.js). Written once per row so
    // re-processing the same shift never messages the employee twice.
    lateNotice: {
      status: { type: String, enum: ["PENDING", "SENT", "FAILED", "SKIPPED"] },
      attempts: { type: Number, default: 0 },
      minutesLate: Number,
      to: String,
      message: String, // error / skip reason, or the text that was sent
      at: Date
    },

    leaveType: {
      type: String,
      default: null
    },

    leaveDuration: {
      type: Number,
      default: 1
    },

    isPaid: {
      type: Boolean,
      default: true
    },
    leavePayStatus: {
      type: String,
      enum: ["FULLY_PAID", "HALF_PAID", "UNPAID"],
      default: "FULLY_PAID"
    },

    // ✅ Manual Edit Tracking
    isManuallyEdited: {
      type: Boolean,
      default: false
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    editedAt: {
      type: Date,
      default: null
    },
    editReason: {
      type: String, // Reason is mandatory for manual edits
      default: ""
    }
  },
  {
    timestamps: true
  }
);

// 🔒 One attendance per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export default mongoose.model("Attendance", attendanceSchema);
