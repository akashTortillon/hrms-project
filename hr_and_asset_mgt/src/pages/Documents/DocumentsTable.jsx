import DataTable from "../../components/reusable/DataTable.jsx";
import "../../style/Document.css";
import SvgIcon from "../../components/svgIcon/svgView.jsx";
import { getExpiryStatusColors, formatDaysLeft } from "../../utils/expiryStatusStyle.js";

const StatusBadge = ({ status }) => {
  const map = {
    Valid: "status-valid",
    "Expiring Soon": "status-warning",
    Critical: "status-critical",
    Expired: "status-expired",
  };

  return (
    <span className={`status-badge ${map[status]}`}>
      {status}
    </span>
  );
};

const DocumentsTable = ({ documents = [], onDelete, onNewVersion, onShowHistory }) => {
  const getFileUrl = (path) => {
    if (!path) return "#";
    const apiOrigin = (import.meta.env.VITE_API_BASE || "").replace(/\/api\/?$/, "");
    return `${apiOrigin}/${String(path).replace(/^\/+/, "")}`;
  };

  const openUrl = (url, filename, shouldDownload = false) => {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    if (shouldDownload) link.download = filename || 'document';
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownload = (url, filename) => {
    openUrl(url, filename, true);
  };

  const columns = [
    {
      key: "document",
      header: "DOCUMENT",
      width: "28%",
      render: (row) => (
        <div className="doc-info">
          <div className="doc-icon">
            <SvgIcon name="document (1)" size={20} />
          </div>
          <div>
            <div className="doc-title">{row.title}</div>
            <div className="doc-sub">{row.type}</div>
          </div>
        </div>
      ),
    },
    {
      key: "company",
      header: "COMPANY / LOCATION",
      width: "18%",
      render: (row) => (
        <>
          <div className="primary">{row.location}</div>
          <div className="secondary">{row.department}</div>
        </>
      ),
    },
    {
      key: "issueDate",
      header: "ISSUE DATE",
      width: "12%",
      render: (row) => row.issueDate,
    },
    {
      key: "expiryDate",
      header: "EXPIRY DATE",
      width: "14%",
      render: (row) => (
        <>
          <div className="primary">{row.expiryDate}</div>
          {row.daysLeft !== undefined && row.daysLeft !== null && (
            <div className="secondary" style={{
              color: row.status === 'Valid' ? 'inherit' : getExpiryStatusColors(row.status).color
            }}>
              {formatDaysLeft(row.daysLeft)}
            </div>
          )}
        </>
      ),
    },
    {
      key: "status",
      header: "STATUS",
      width: "14%",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "ACTIONS",
      width: "14%",
      render: (row) => (
        <div className="action-icons">
          <a
            href={row.fileUrl || getFileUrl(row.filePath)}
            target="_blank"
            rel="noopener noreferrer"
            className="primary"
            style={{ cursor: 'pointer' }}
            title="View"
            onClick={(event) => {
              if (!row.fileUrl && row.isPersonal) {
                event.preventDefault();
              }
            }}
          >
            <SvgIcon name="eye" size={18} />
          </a>

          <span
            onClick={() => {
              const url = row.fileUrl || getFileUrl(row.filePath);
              // Extract extension or default to .pdf
              const ext = row.filePath?.split('.').pop() || 'pdf';
              const filename = `${row.title}.${ext}`;
              handleDownload(url, filename);
            }}
            className="success"
            style={{ cursor: 'pointer' }}
            title="Download"
          >
            <SvgIcon name="download" size={18} />
          </span>

          {onNewVersion && !row.isPersonal && (
            <span
              onClick={() => onNewVersion(row)}
              style={{ cursor: 'pointer', color: '#2563eb' }}
              title="Upload new version (renewal)"
            >
              <SvgIcon name="upload" size={18} autoColor={false} className="svg-icon-blue" />
            </span>
          )}

          {/* Shown on every company document: one with no renewals yet has just Version 1.
              The badge counts versions once there is more than one. */}
          {onShowHistory && !row.isPersonal && (
            <span
              onClick={() => onShowHistory(row)}
              style={{ cursor: 'pointer', color: '#7c3aed', display: 'inline-flex', alignItems: 'center', gap: 2 }}
              title={`Version history (${(row.previousVersions?.length || 0) + 1} version${row.previousVersions?.length ? 's' : ''})`}
            >
              <SvgIcon name="history" size={18} autoColor={false} className="svg-icon-purple" />
              {row.previousVersions?.length > 0 && (
                <span style={{ fontSize: 11, fontWeight: 700 }}>{row.previousVersions.length + 1}</span>
              )}
            </span>
          )}

          {onDelete && (
            <span
              className="danger"
              onClick={() => onDelete(row._id || row.id)}
              style={{ cursor: 'pointer' }}
              title="Delete"
            >
              <SvgIcon name="delete" size={18} />
            </span>
          )}
        </div>
      ),
    },
  ];

  return <DataTable columns={columns} data={documents} />;
};

export default DocumentsTable;
