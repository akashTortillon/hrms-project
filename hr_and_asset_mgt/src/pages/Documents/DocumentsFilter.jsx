import React from "react";
import "../../style/Document.css";
import SvgIcon from "../../components/svgIcon/svgView.jsx";


const DocumentsFilter = ({
  search = "",
  onSearchChange,
  type = "All Types",
  status = "All Status",
  onTypeChange,
  onStatusChange,
  total = 0,
  view = "list",
  onViewChange,
  typeOptions = ["All Types"],
  statusOptions = ["All Status"],
  showCompanyFilter = false,
  company = "",
  onCompanyChange,
  companyOptions = [],
  branch = "",
  onBranchChange,
  branchOptions = []
}) => {
  return (
    <div className="documents-filter">
      {/* Top Controls */}
      <div className="filter-controls">
        {/* Search */}
        <div className="search-box">
          <SvgIcon name="search" size={18} />
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        {/* Type Filter */}
        <div className="doc-filter-select">
          <select
            value={type}
            onChange={(e) => onTypeChange(e.target.value)}
          >
            {typeOptions.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div className="doc-filter-select">
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            {statusOptions.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>

        {/* Company Filter (company documents view only) */}
        {showCompanyFilter && (
          <div className="doc-filter-select">
            <select
              value={company}
              onChange={(e) => onCompanyChange(e.target.value)}
            >
              <option value="">All Companies</option>
              {companyOptions.map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Branch Filter - appears once a company is picked, lists that company's branches */}
        {showCompanyFilter && company && (
          <div className="doc-filter-select">
            <select
              value={branch}
              onChange={(e) => onBranchChange(e.target.value)}
              aria-label="Filter by branch"
            >
              <option value="">All Branches</option>
              {branchOptions.map(b => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Bottom Info */}
      <div className="filter-footer">
        <span className="count-text">
          Showing {total} of {total} documents
        </span>

        <div className="view-toggle">
          <button
            className={view === "list" ? "active" : ""}
            onClick={() => onViewChange("list")}
          >
            List
          </button>
          <button
            className={view === "grid" ? "active" : ""}
            onClick={() => onViewChange("grid")}
          >
            Grid
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentsFilter;
