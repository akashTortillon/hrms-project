// One colour per document expiry status, shared by every screen that shows one
// (Documents table/grid, employee profile Documents tab). Statuses come from the
// backend's computeExpiryStatus: Valid (> 30 days), Expiring Soon (11-30 days),
// Critical (0-10 days), Expired (past).
export const EXPIRY_STATUS_COLORS = {
  Valid: { background: "#ecfdf3", color: "#16a34a" },
  "Expiring Soon": { background: "#fffbeb", color: "#d97706" },
  Critical: { background: "#fff1e6", color: "#ea580c" },
  Expired: { background: "#fef2f2", color: "#dc2626" },
};

const NEUTRAL = { background: "#f1f5f9", color: "#475569" };

export const getExpiryStatusColors = (status) => EXPIRY_STATUS_COLORS[status] || NEUTRAL;

// "12 days left", "Expires today", "Expired 3 days ago".
export const formatDaysLeft = (daysLeft) => {
  if (daysLeft === null || daysLeft === undefined) return "";
  if (daysLeft < 0) {
    const ago = Math.abs(daysLeft);
    return `Expired ${ago} day${ago === 1 ? "" : "s"} ago`;
  }
  if (daysLeft === 0) return "Expires today";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
};
