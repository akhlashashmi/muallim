import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface AdminPaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
}

export const AdminPagination: React.FC<AdminPaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  itemLabel = 'records',
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safeCurrentPage * pageSize);

  // Generate page numbers with ellipsis
  const getPageNumbers = (): Array<number | '...'> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: Array<number | '...'> = [1];
    const leftBound = Math.max(2, safeCurrentPage - 1);
    const rightBound = Math.min(totalPages - 1, safeCurrentPage + 1);

    if (leftBound > 2) {
      pages.push('...');
    }

    for (let p = leftBound; p <= rightBound; p++) {
      pages.push(p);
    }

    if (rightBound < totalPages - 1) {
      pages.push('...');
    }

    pages.push(totalPages);
    return pages;
  };

  if (totalItems === 0) {
    return null;
  }

  return (
    <div className="admin-pagination-bar" aria-label="Pagination Navigation">
      {/* Record Counter Info */}
      <div className="pagination-info">
        <span>
          Showing <strong>{startItem}–{endItem}</strong> of <strong>{totalItems}</strong> {itemLabel}
        </span>
      </div>

      <div className="pagination-controls-group">
        {/* Page size selector */}
        {onPageSizeChange && (
          <div className="pagination-size-select-wrap">
            <span className="pagination-size-label">Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="pagination-size-select"
              aria-label="Items per page"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="pagination-buttons">
          <button
            type="button"
            className="pagination-nav-btn"
            onClick={() => onPageChange(1)}
            disabled={safeCurrentPage === 1}
            title="First page"
            aria-label="First page"
          >
            <ChevronsLeft size={15} />
          </button>

          <button
            type="button"
            className="pagination-nav-btn"
            onClick={() => onPageChange(safeCurrentPage - 1)}
            disabled={safeCurrentPage === 1}
            title="Previous page"
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>

          {/* Page numbers */}
          <div className="pagination-pages-list">
            {getPageNumbers().map((p, idx) => {
              if (p === '...') {
                return (
                  <span key={`ellipsis-${idx}`} className="pagination-ellipsis">
                    …
                  </span>
                );
              }
              const isActive = p === safeCurrentPage;
              return (
                <button
                  key={p}
                  type="button"
                  className={`pagination-page-btn ${isActive ? 'pagination-page-btn--active' : ''}`}
                  onClick={() => onPageChange(p)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pagination-nav-btn"
            onClick={() => onPageChange(safeCurrentPage + 1)}
            disabled={safeCurrentPage === totalPages}
            title="Next page"
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>

          <button
            type="button"
            className="pagination-nav-btn"
            onClick={() => onPageChange(totalPages)}
            disabled={safeCurrentPage === totalPages}
            title="Last page"
            aria-label="Last page"
          >
            <ChevronsRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
