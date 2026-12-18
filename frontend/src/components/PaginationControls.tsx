interface PaginationControlsProps {
  page: number;
  pageSize: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

export function PaginationControls({
  page,
  pageSize,
  totalItems,
  itemLabel = 'records',
  onPageChange,
}: PaginationControlsProps) {
  if (totalItems === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);

  return (
    <div className="px-gutter-lg py-3 border-t border-outline flex flex-wrap items-center justify-between gap-2">
      <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
        Showing {start}–{end} of {totalItems} {itemLabel}
      </span>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire disabled:opacity-40 font-label text-label-sm text-on-surface cursor-pointer"
        >
          Previous
        </button>
        <span className="px-2 font-label tabular-nums text-mono-sm text-on-surface">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire disabled:opacity-40 font-label text-label-sm text-on-surface cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
}
