import "../../style/UploadDocumentModal.css";
import SvgIcon from "../../components/svgIcon/svgView.jsx";
import { getExpiryStatusColors } from "../../utils/expiryStatusStyle.js";

const fmt = (value) => (value ? new Date(value).toISOString().split("T")[0] : "N/A");

// Lists every version of one company document: the current one first, then older
// versions (newest first) that were replaced by a renewal upload.
export default function DocumentVersionHistoryModal({ doc, onClose }) {
  if (!doc) return null;

  const versions = [
    {
      key: "current",
      label: "Current",
      issueDate: doc.issueDate,
      expiryDate: doc.expiryDate,
      status: doc.status,
      uploadedAt: doc.uploadedAt,
      fileUrl: doc.fileUrl,
    },
    ...(doc.previousVersions || []).map((v, i, arr) => ({
      key: v._id,
      label: `Version ${arr.length - i}`,
      issueDate: fmt(v.issueDate),
      expiryDate: fmt(v.expiryDate),
      status: v.status,
      uploadedAt: v.uploadedAt || v.createdAt,
      replacedAt: v.supersededAt,
      fileUrl: v.fileUrl,
    })),
  ];

  return (
    <div className="upload-docs-modal-backdrop" onClick={onClose}>
      <div className="upload-docs-modal-container" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 760 }}>
        <div className="upload-docs-modal-header">
          <h3>Version History · {doc.title}</h3>
          <button className="upload-docs-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="upload-docs-modal-body">
          <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
            {doc.type}{doc.rawLocation ? ` · ${doc.rawLocation}` : ""} · {versions.length} version{versions.length === 1 ? "" : "s"}
          </div>

          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b" }}>
                  <th style={{ padding: "10px 12px" }}>Version</th>
                  <th style={{ padding: "10px 12px" }}>Issue Date</th>
                  <th style={{ padding: "10px 12px" }}>Expiry Date</th>
                  <th style={{ padding: "10px 12px" }}>Status</th>
                  <th style={{ padding: "10px 12px" }}>Uploaded</th>
                  <th style={{ padding: "10px 12px" }}>File</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => {
                  const colors = getExpiryStatusColors(v.status);
                  return (
                    <tr key={v.key} style={{ borderTop: "1px solid #f1f5f9", background: v.key === "current" ? "#f0f9ff" : "white" }}>
                      <td style={{ padding: "10px 12px", fontWeight: 600, color: "#1f2937" }}>
                        {v.label}
                        {v.replacedAt && (
                          <div style={{ fontWeight: 400, fontSize: 11, color: "#94a3b8" }}>Replaced {fmt(v.replacedAt)}</div>
                        )}
                      </td>
                      <td style={{ padding: "10px 12px", color: "#475569" }}>{v.issueDate || "N/A"}</td>
                      <td style={{ padding: "10px 12px", color: "#475569" }}>{v.expiryDate || "N/A"}</td>
                      <td style={{ padding: "10px 12px" }}>
                        <span style={{ ...colors, padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{v.status}</span>
                      </td>
                      <td style={{ padding: "10px 12px", color: "#475569" }}>{fmt(v.uploadedAt)}</td>
                      <td style={{ padding: "10px 12px" }}>
                        {v.fileUrl ? (
                          <a href={v.fileUrl} target="_blank" rel="noopener noreferrer" title="View" style={{ color: "#2563eb" }}>
                            <SvgIcon name="eye" size={18} />
                          </a>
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
