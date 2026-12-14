import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { DataTablePagination } from './DataTablePagination';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTablePaginationState {
  /** 0-based page index. */
  page: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  rowKey: (row: T, index: number) => string | number;
  title?: string;
  subtitle?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  toolbarActions?: ReactNode;
  activeFilterCount?: number;
  onClearFilters?: () => void;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  pagination?: DataTablePaginationState;
  className?: string;
}

/**
 * Shared enterprise tabular list component. Handles heading/filter slots,
 * non-jarring background refetch progress, skeletons, error retry, and pagination.
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  title,
  subtitle,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  toolbarActions,
  activeFilterCount = 0,
  onClearFilters,
  isLoading = false,
  isFetching = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  pagination,
  className,
}: DataTableProps<T>) {
  const showToolbar = Boolean(
    title || subtitle || onSearchChange || filters || toolbarActions || activeFilterCount > 0,
  );

  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-card', className)}>
      {showToolbar ? (
        <div className="flex flex-col gap-3 border-b border-border p-4">
          {title || subtitle || toolbarActions ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {title ? <h2 className="text-base font-semibold text-foreground">{title}</h2> : null}
                {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
              </div>
              {toolbarActions ? <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div> : null}
            </div>
          ) : null}

          {onSearchChange || filters || activeFilterCount > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {onSearchChange ? (
                <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchValue ?? ''}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="pl-8"
                  />
                </div>
              ) : null}

              {filters ? <div className="flex flex-wrap items-center gap-2">{filters}</div> : null}

              {activeFilterCount > 0 && onClearFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClearFilters}
                  className="text-xs text-muted-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear ({activeFilterCount})
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Subtle top progress bar during background page/filter transitions without layout shift. */}
      <div className="h-0.5 w-full bg-transparent">
        {isFetching && !isLoading ? (
          <div className="h-full w-full animate-pulse bg-primary/80" />
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium text-muted-foreground">
              {columns.map((col) => (
                <th key={col.key} className={cn('px-4 py-2.5 font-medium', col.headerClassName)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <Skeleton className="h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-destructive" />
                    <p className="text-sm font-medium text-foreground">{error}</p>
                    {onRetry ? (
                      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{emptyDescription}</p>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  className="transition-colors hover:bg-muted/30"
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-4 py-3 align-middle', col.cellClassName)}>
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination ? (
        <DataTablePagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          totalElements={pagination.totalElements}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
          onPageSizeChange={pagination.onPageSizeChange}
          disabled={isLoading}
        />
      ) : null}
    </div>
  );
}
