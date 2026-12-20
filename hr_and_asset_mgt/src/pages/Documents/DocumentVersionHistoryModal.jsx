import "../../style/UploadDocumentModal.css";
import SvgIcon from "../../components/svgIcon/svgView.jsx";
import { getExpiryStatusColors } from "../../utils/expiryStatusStyle.js";

const fmt = (value) => {
  if (!value || value === "N/A") return "N/A";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString().split("T")[0];
};

const openFile = (url, filename, download = false) => {
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  if (download) link.download = filename || "document";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const cell = { padding: "10px 12px", color: "#475569", whiteSpace: "nowrap" };

// Every version of one company document, oldest first: the first upload is Version 1,
// each renewal adds the next number, and the current (live) copy is the last row.
export default function DocumentVersionHistoryModal({ doc, onClose }) {
  if (!doc) return null;

  const older = [...(doc.previousVersions || [])].reverse(); // API sends newest first
  const rows = [
    ...older.map((v) => ({
      key: v._id,
      issueDate: v.issueDate,
      expiryDate: v.expiryDate,
      status: v.status,
      uploadedAt: v.uploadedAt || v.createdAt,
      uploadedBy: v.uploadedBy?.name || "",
      replacedAt: v.supersededAt,
      fileUrl: v.fileUrl,
      filePath: v.filePath,
      isCurrent: false,
    })),
    {
      key: doc._id,
      issueDate: doc.issueDate,
      expiryDate: doc.expiryDate,
      status: doc.status,
      uploadedAt: doc.uploadedAt,
      uploadedBy: doc.uploadedByName || "",
      replacedAt: null,
      fileUrl: doc.fileUrl,
      filePath: doc.filePath,
      isCurrent: true,
    },
  ].map((r, i) => ({ ...r, version: i + 1 }));

  // Newest on top, numbers still counted from the oldest.
  const shown = [...rows].reverse();

  return (
    <div className="upload-docs-modal-backdrop" onClick={onClose}>
      <div className="upload-docs-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 940, width: "95%" }}>
        <div className="upload-docs-modal-header">
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <SvgIcon name="history" size={20} autoColor={false} className="svg-icon-purple" />
            Version History · {doc.title}
          </h3>
          <button className="upload-docs-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="upload-docs-modal-body">
          <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
            {doc.type}{doc.rawLocation ? ` · ${doc.rawLocation}` : ""} · {rows.length} version{rows.length === 1 ? "" : "s"}
          </div>

          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b" }}>
                  {["Version", "Issue Date", "Expiry Date", "Status", "Uploaded On", "Uploaded By", "Replaced On", "Actions"].map((h) => (
                    <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((v) => {
                  const ext = v.filePath?.split(".").pop() || "pdf";
                  return (
                    <tr key={v.key} style={{ borderTop: "1px solid #f1f5f9", background: v.isCurrent ? "#f0f9ff" : "white" }}>
                      <td style={{ ...cell, fontWeight: 700, color: "#1f2937" }}>
                        Version {v.version}
                        {v.isCurrent && (
                          <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: "#1d4ed8", background: "#dbeafe", borderRadius: 999, padding: "2px 8px" }}>Current</span>
                        )}
                      </td>
                      <td style={cell}>{fmt(v.issueDate)}</td>
                      <td style={cell}>{fmt(v.expiryDate)}</td>
                      <td style={cell}>
                        <span style={{ ...getExpiryStatusColors(v.status), padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{v.status}</span>
                      </td>
                      <td style={cell}>{fmt(v.uploadedAt)}</td>
                      <td style={cell}>{v.uploadedBy || "—"}</td>
                      <td style={cell}>{v.replacedAt ? fmt(v.replacedAt) : "—"}</td>
                      <td style={cell}>
                        {v.fileUrl ? (
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              type="button"
                              onClick={() => openFile(v.fileUrl)}
                              style={{ border: "1px solid #2563eb", background: "#eff6ff", color: "#1d4ed8", borderRadius: 6, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openFile(v.fileUrl, `${doc.title} - Version ${v.version}.${ext}`, true)}
                              title="Download"
                              style={{ border: "1px solid #e5e7eb", background: "white", borderRadius: 6, padding: "4px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                            >
                              <SvgIcon name="download" size={14} />
                            </button>
                          </div>
                        ) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
