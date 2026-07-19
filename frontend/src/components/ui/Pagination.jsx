import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ page, totalPages, totalItems, pageSize, onPageChange }) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex items-center justify-between px-1 pt-4">
      <p className="text-sm text-navy-500 dark:text-navy-400">
        Showing <span className="font-medium text-navy-700 dark:text-navy-200">{start}-{end}</span> of{" "}
        <span className="font-medium text-navy-700 dark:text-navy-200">{totalItems}</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-navy-200 dark:border-navy-600 text-navy-600 dark:text-navy-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-navy-50 dark:hover:bg-navy-700 transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm text-navy-600 dark:text-navy-300 min-w-[70px] text-center">
          Page {page} of {totalPages}
        </span>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-navy-200 dark:border-navy-600 text-navy-600 dark:text-navy-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-navy-50 dark:hover:bg-navy-700 transition-colors"
          aria-label="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
