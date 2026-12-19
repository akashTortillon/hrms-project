


import React, { useState, useEffect, useMemo } from "react";
import "../../style/EmployeeRequests.css";
import SubmitRequestModal from "./SubmitRequestModal";
import { getMyRequests, withdrawRequest, downloadDocument, getMedicalDocumentUrl } from "../../services/requestService.js";
import { toast } from "react-toastify";
import SvgIcon from "../../components/svgIcon/svgView";
import Card from "../../components/reusable/Card";
import { round2 } from "../../utils/round.js";
import { getMyWallets } from "../../services/leaveWalletService.js";

// Colour variants cycled across leave-type cards (styles live in the shared Card CSS).
const LEAVE_CARD_COLORS = ["blue", "green", "orange", "lightblue", "yellow", "red"];

/* ----------------------------------
   ✅ STATUS TEXT HELPER (DYNAMIC)
---------------------------------- */
const getStatusText = (req) => {
  if (req.status === "MANAGER_APPROVED") {
    const managerName = req.managerApproval?.actedBy?.name || "Manager";
    const managerDate = req.managerApproval?.actedAt
      ? new Date(req.managerApproval.actedAt).toLocaleDateString()
      : "";
    return `Approved by ${managerName} on ${managerDate} and waiting for HR review`;
  }

  if (req.status === "FINANCE_APPROVED") {
    const financeName = req.financeApproval?.actedBy?.name || "Finance Manager";
    const financeDate = req.financeApproval?.actedAt
      ? new Date(req.financeApproval.actedAt).toLocaleDateString()
      : "";
    return `Approved by ${financeName} on ${financeDate} and waiting for HR review`;
  }

  if (!req.approvedAt || !req.approvedBy) return null;

  const date = new Date(req.approvedAt).toLocaleDateString();

  const approverName = req.approvedBy?.name || "Admin";
  const approverRole = req.approvedBy?.role || "";

  const roleLabel = approverRole ? ` (${approverRole})` : "";

  if (req.status === "APPROVED")
    return `Approved by ${approverName}${roleLabel} on ${date}`;

  if (req.status === "REJECTED")
    return `Rejected by ${approverName}${roleLabel} on ${date}`;

  if (req.status === "COMPLETED")
    return `Completed by ${approverName}${roleLabel} on ${date}`;

  return null;
};

export default function EmployeeRequests() {
  const [openModal, setOpenModal] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [requestType, setRequestType] = useState("All");
  const [status, setStatus] = useState("All");

  // Leave wallets (credited / used / balance per leave type) from the leave-wallet API.
  // null = not loaded or failed, which makes the cards fall back to summing requests.
  const [wallets, setWallets] = useState(null);

  useEffect(() => {
    fetchRequests();
    fetchWallets();
  }, []);

  const fetchWallets = async () => {
    try {
      const response = await getMyWallets();
      setWallets(response?.success && Array.isArray(response.data) ? response.data : null);
    } catch (error) {
      console.error("Failed to fetch leave wallet:", error);
      setWallets(null);
    }
  };

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const response = await getMyRequests();
      if (response.success) {
        setRequests(response.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch requests:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async (requestId) => {
    try {
      const response = await withdrawRequest(requestId);
      if (response.success) {
        toast.success(response.message || "Request withdrawn successfully");
        fetchRequests();
      } else {
        toast.error(response.message || "Failed to withdraw request");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Failed to withdraw request"
      );
    }
  };

  /* ----------------------------------
     LEAVE SUMMARY CARDS
     One card per leave type from the wallet (used / credited, remaining).
     Fallback when the wallet is unavailable or empty: sum approved/completed
     LEAVE requests per leave type (names matched case-insensitively), no limit.
  ---------------------------------- */
  const leaveCards = useMemo(() => {
    if (wallets && wallets.length > 0) {
      return wallets.map((w) => ({
        key: String(w.leaveTypeId || w.leaveTypeName),
        name: w.leaveTypeName,
        used: round2(Number(w.usedDays || 0)),
        total: round2(Number(w.creditedDays || 0)),
        remaining: round2(Number(w.balanceDays || 0)),
      }));
    }

    const byType = new Map();
    requests.forEach((req) => {
      if (req.requestType !== "LEAVE" || !["APPROVED", "COMPLETED"].includes(req.status)) return;
      const name = (req.details?.leaveType || "").trim();
      if (!name) return;
      const key = name.toLowerCase();
      const entry = byType.get(key) || { key, name, used: 0, total: null, remaining: null };
      entry.used = round2(entry.used + Number(req.details?.numberOfDays || 0));
      byType.set(key, entry);
    });
    return [...byType.values()];
  }, [wallets, requests]);

  const getProgress = (used, total) => {
    if (!total) return 0;
    return Math.min((used / total) * 100, 100);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toISOString().split("T")[0];
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      PENDING: {
        label: "Pending",
        class: "status-pending",
        icon: <SvgIcon name="circle-tick" size={15} />
      },
      MANAGER_APPROVED: {
        label: "Manager Approved",
        class: "status-approved",
        icon: <SvgIcon name="circle-tick" size={15} />
      },
      FINANCE_APPROVED: {
        label: "Finance Approved",
        class: "status-approved",
        icon: <SvgIcon name="circle-tick" size={15} />
      },
      APPROVED: {
        label: "Approved",
        class: "status-approved",
        icon: <SvgIcon name="circle-tick" size={15} />
      },
      REJECTED: {
        label: "Rejected",
        class: "status-rejected",
        icon: <SvgIcon name="circle-xmark" size={15} />
      },
      COMPLETED: {
        label: "Completed",
        class: "status-completed",
        icon: <SvgIcon name="circle-tick" size={15} />
      },
      WITHDRAWN: {
        label: "Withdrawn",
        class: "status-withdrawn",
        icon: <SvgIcon name="arrow-uturn-cw-left" size={15} />
      }
    };

    const config = statusConfig[status] || statusConfig.PENDING;

    return (
      <span className={`status-badge ${config.class}`}>
        <span className="status-icon">{config.icon}</span>
        {config.label}
      </span>
    );
  };

  /* ----------------------------------
     REQUEST LABELS & DETAILS
  ---------------------------------- */

  // ✅ UPDATED: Salary subType support (loan / advance)
  const getRequestTypeLabel = (request) => {
    if (request.requestType === "LEAVE") return request.details.leaveType;

    if (request.requestType === "SALARY") {
      return request.details?.subType === "loan"
        ? "Loan Application"
        : "Salary Advance";
    }

    if (request.requestType === "DOCUMENT") return "Document Request";
    return request.requestType;
  };

  const getRequestDetails = (request) => {
    if (request.requestType === "LEAVE") {
      const days = request.details.numberOfDays
        ? ` (${round2(request.details.numberOfDays)} days)`
        : "";
      return `${request.details.fromDate} to ${request.details.toDate}${days}`;
    }
    if (request.requestType === "SALARY") {
      const requestedAmount = request.details?.requestedAmount ?? request.details?.amount;
      const financeApprovedAmount = request.details?.financeApprovedAmount;
      const finalApprovedAmount = request.status === "APPROVED" ? request.details?.amount : null;
      const parts = [`Requested: AED ${requestedAmount}`];

      if (financeApprovedAmount !== undefined && financeApprovedAmount !== null) {
        parts.push(`Finance approved: AED ${financeApprovedAmount}`);
      }

      if (finalApprovedAmount !== null) {
        parts.push(`Final approved: AED ${finalApprovedAmount}`);
      }

      // Same paid/outstanding computation as EmployeeDetail.jsx's admin Loans tab
      // progress bar - only meaningful once the loan is actually disbursed/approved.
      if (request.details?.subType === "loan" && request.status === "APPROVED") {
        const total = request.details?.totalRepaymentAmount || request.details?.amount;
        const paid = (request.payrollDeductions || []).reduce((acc, curr) => acc + curr.amount, 0)
          + (request.details?.extraPayments || []).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
        const outstanding = Math.max(Number(total) - paid, 0);
        parts.push(`Paid: AED ${paid.toFixed(2)}`);
        parts.push(`Outstanding: AED ${outstanding.toFixed(2)}`);
      }

      return parts.join(" • ");
    }
    if (request.requestType === "DOCUMENT") {
      return `Document: ${request.details.documentType}`;
    }
    return "";
  };

  // ✅ UPDATED: Use service function for download
  // A LOCAL-storage url comes back as a relative path (e.g. "/leave-medical-
  // documents/xyz.pdf") - same convention DocumentsTable.jsx's getFileUrl uses -
  // so prefix it with the API origin before opening; an S3 url is already absolute.
  const handleViewMedicalDocument = async (requestId) => {
    try {
      const { url } = await getMedicalDocumentUrl(requestId);
      const resolvedUrl = /^https?:\/\//i.test(url)
        ? url
        : `${(import.meta.env.VITE_API_BASE || "").replace(/\/api\/?$/, "")}${url}`;
      window.open(resolvedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        error.message ||
        "Failed to load medical document"
      );
    }
  };

  const handleDownloadDocument = async (requestId) => {
    try {
      const blob = await downloadDocument(requestId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `document-${requestId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success("Document downloaded successfully");
    } catch (error) {
      console.error('Download error:', error);
      toast.error(
        error.response?.data?.message ||
        error.message ||
        'Failed to download document'
      );
    }
  };





  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      // 🔍 Search (ID / type / leave type)
      const searchText = search.toLowerCase();

      const matchesSearch =
        !searchText ||
        req.requestId?.toLowerCase().includes(searchText) ||
        req.requestType?.toLowerCase().includes(searchText) ||
        req.details?.leaveType?.toLowerCase().includes(searchText);

      // 📌 Request Type filter
      const matchesType =
        requestType === "All" || req.requestType === requestType;

      //  Status filter
      const matchesStatus =
        status === "All" || req.status === status;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [requests, search, requestType, status]);





  return (
    <div className="employee-requests">
      {/* HEADER */}
      <div className="requests-header">
        <div>
          <h1 className="requests-title">My Requests</h1>
          <p className="requests-subtitle">Submit and track your requests</p>
        </div>

        <button className="new-request-btn" onClick={() => setOpenModal(true)}>
          <span className="plus">＋</span>
          New Request
        </button>
      </div>

      {/* LEAVE SUMMARY */}
      <div className="leave-cards">
        {leaveCards.map((card, index) => {
          const { used, total, remaining } = card;
          const progress = getProgress(used, total);
          const color = LEAVE_CARD_COLORS[index % LEAVE_CARD_COLORS.length];

          return (
            <Card key={card.key} luxury={true} className={`leave-summary-card vibrant-${color}`}>
              <div className="leave-card-content">
                <div className="leave-card-main">
                  <div className="leave-card-info">
                    <span className="leave-title">{card.name}</span>
                    <span className="leave-count">
                      <strong>{used}</strong>{" "}
                      {total ? `/ ${total} days` : "days taken"}
                      {remaining !== null && ` • ${remaining} remaining`}
                    </span>
                  </div>
                  <div className="leave-card-icon-wrapper">
                    <SvgIcon name="calendar" size={24} color="#ffffff" />
                  </div>
                </div>

                <div className="progress-container">
                  <div className="progress-bar-luxury">
                    <div
                      className="progress-fill-luxury"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>


      {/* Requests Filters */}
      <div className="requests-filters-card">
        <div className="requests-filters">

          {/* Search */}
          <div className="requests-search">
            <SvgIcon name="search" size={18} />
            <input
              type="text"
              placeholder="Search by request type ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Request Type */}
          <select
            className="requests-select"
            value={requestType}
            onChange={(e) => setRequestType(e.target.value)}
          >
            <option value="All">All Request Types</option>
            <option value="LEAVE">Leave</option>
            <option value="SALARY">Salary</option>
            <option value="DOCUMENT">Document</option>
          </select>

          {/* Status */}
          <select
            className="requests-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="All">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="COMPLETED">Completed</option>
          </select>


        </div>

        <div className="requests-count">
          Showing {filteredRequests.length} Requests

        </div>
      </div>






      {/* REQUEST HISTORY */}
      <div className="request-history-section">
        {loading ? (
          <div className="loading-message">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="no-requests">No requests submitted yet</div>
        ) : (
          <div className="request-list">
            {filteredRequests.map((request) => {
              const statusText = getStatusText(request);

              return (
                <div key={request._id} className="request-item">
                  <div className="request-item-content">
                    <div className="request-item-header">
                      <h3 className="request-item-title">
                        {getRequestTypeLabel(request)}
                      </h3>
                      {getStatusBadge(request.status)}
                    </div>

                    <div className="request-item-meta">
                      Request ID: {request.requestId} • Submitted:{" "}
                      {formatDate(request.submittedAt)}
                    </div>

                    <div className="request-item-details">
                      {getRequestDetails(request)}
                    </div>

                    {/* ✅ STATUS NOTE */}
                    {statusText && (
                      <div className="request-status-note">
                        {statusText}
                      </div>
                    )}

                    {/* ✅ REJECTION REASON */}
                    {request.status === "REJECTED" &&
                      request.rejectionReason && (
                        <div className="request-rejection-reason">
                          <strong>Rejection Reason:</strong>{" "}
                          {request.rejectionReason}
                        </div>
                      )}
                  </div>

                  <div className="request-item-actions">
                    {request.status === "PENDING" && (
                      <button
                        className="withdraw-btn"
                        onClick={() => handleWithdraw(request._id)}
                      >
                        Withdraw
                      </button>
                    )}
                    {request.requestType === "LEAVE" &&
                      request.details?.hasMedicalDocument && (
                        <button
                          className="download-btn"
                          onClick={() => handleViewMedicalDocument(request._id)}
                        >
                          📄 View Medical Document
                        </button>
                      )}
                    {/* ✅ UPDATED: Download button for completed document requests */}
                    {request.requestType === "DOCUMENT" &&
                      request.status === "COMPLETED" &&
                      request.uploadedDocument && (
                        <button
                          className="download-btn"
                          onClick={() => handleDownloadDocument(request._id)}
                        >
                          Download Document
                        </button>
                      )}
                    {/* <button className="view-details-btn">
                      View Details
                    </button> */}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {openModal && (
        <SubmitRequestModal
          onClose={() => setOpenModal(false)}
          onSuccess={fetchRequests}
        />
      )}
    </div>
  );
}
