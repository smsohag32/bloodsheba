import { useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatNumber } from '@/lib/utils';

export interface DataTablePaginationProps {
  /** 0-based current page index. */
  page: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
}

const DEFAULT_PAGE_SIZES = [10, 20, 50, 100] as const;

/**
 * Computes a compact 0-based sliding page window with ellipsis sentinels
 * so datasets with thousands or millions of pages stay navigable.
 */
function buildPageWindow(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const items: Array<number | 'ellipsis'> = [0];
  const start = Math.max(1, currentPage - 1);
  const end = Math.min(totalPages - 2, currentPage + 1);

  if (start > 1) items.push('ellipsis');
  for (let p = start; p <= end; p += 1) {
    items.push(p);
  }
  if (end < totalPages - 2) items.push('ellipsis');

  items.push(totalPages - 1);
  return items;
}

/** Enterprise server-side pagination footer with sliding window, page jump, and rows-per-page selector. */
export function DataTablePagination({
  page,
  pageSize,
  totalElements,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  disabled = false,
}: DataTablePaginationProps) {
  const [jumpInput, setJumpInput] = useState('');

  const safeTotalPages = Math.max(1, totalPages);
  const from = totalElements === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(totalElements, (page + 1) * pageSize);
  const pages = buildPageWindow(page, safeTotalPages);

  function handleJumpSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Number.parseInt(jumpInput, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(Math.max(1, parsed), safeTotalPages) - 1;
    onPageChange(clamped);
    setJumpInput('');
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-4">
        <span className="tabular-nums">
          Showing <strong className="font-medium text-foreground">{formatNumber(from)}</strong>–
          <strong className="font-medium text-foreground">{formatNumber(to)}</strong> of{' '}
          <strong className="font-medium text-foreground">{formatNumber(totalElements)}</strong>
        </span>

        <div className="flex items-center gap-2">
          <span>Rows</span>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => onPageSizeChange(Number(val))}
            disabled={disabled}
          >
            <SelectTrigger className="h-8 w-[72px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={disabled || page <= 0}
          onClick={() => onPageChange(0)}
          aria-label="First page"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={disabled || page <= 0}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>

        {pages.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`ellipsis-${idx}`} className="px-1.5 text-muted-foreground select-none">
              …
            </span>
          ) : (
            <Button
              key={entry}
              type="button"
              variant={entry === page ? 'default' : 'outline'}
              size="sm"
              className="h-8 min-w-8 px-2 tabular-nums"
              disabled={disabled}
              onClick={() => onPageChange(entry)}
            >
              {formatNumber(entry + 1)}
            </Button>
          ),
        )}

        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={disabled || page >= safeTotalPages - 1}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8"
          disabled={disabled || page >= safeTotalPages - 1}
          onClick={() => onPageChange(safeTotalPages - 1)}
          aria-label="Last page"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>

        {safeTotalPages > 5 ? (
          <form onSubmit={handleJumpSubmit} className="ml-1 flex items-center gap-1.5">
            <Input
              type="number"
              min={1}
              max={safeTotalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder="Page"
              className="h-8 w-16 px-2 text-xs tabular-nums"
              aria-label="Go to page"
              disabled={disabled}
            />
            <Button type="submit" variant="outline" size="sm" className="h-8 px-2.5 text-xs" disabled={disabled}>
              Go
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
