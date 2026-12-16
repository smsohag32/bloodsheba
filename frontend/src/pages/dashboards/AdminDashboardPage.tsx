import { useMemo, useState } from 'react';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { BLOOD_GROUPS } from '@/lib/constants';
import { formatDateTime, formatNumber, getApiErrorMessage } from '@/lib/utils';
import {
  useGetAdminAnalyticsQuery,
  useListAuditLogsQuery,
  type AuditLogItem,
} from '@/store/api';

const ALL_ENTITIES = '__all__';

/** Super Admin dashboard for system-wide analytics, blood group distribution, and immutable audit logs. */
export function AdminDashboardPage() {
  const [entityType, setEntityType] = useState<string>(ALL_ENTITIES);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const { data: analyticsRes, isLoading: loadingAnalytics } = useGetAdminAnalyticsQuery();
  const {
    data: auditRes,
    isLoading: loadingAudit,
    isFetching: fetchingAudit,
    error: auditError,
    refetch: refetchAudit,
  } = useListAuditLogsQuery({
    entityType: entityType !== ALL_ENTITIES ? entityType : undefined,
    page: page + 1,
    pageSize,
  });

  const analytics = analyticsRes?.data.analytics;
  const auditLogs = auditRes?.data.items ?? [];
  const pagination = auditRes?.data.pagination;

  const maxBloodCount = Math.max(
    1,
    ...BLOOD_GROUPS.map((bg) => analytics?.donors.byBloodGroup[bg] ?? 0),
  );

  const auditColumns = useMemo<DataTableColumn<AuditLogItem>[]>(
    () => [
      {
        key: 'time',
        header: 'Timestamp',
        cellClassName: 'text-xs text-muted-foreground tabular-nums',
        cell: (row) => formatDateTime(row.createdAt),
      },
      {
        key: 'action',
        header: 'Action',
        cellClassName: 'font-mono text-xs font-medium',
        cell: (row) => row.action,
      },
      {
        key: 'entity',
        header: 'Entity',
        cell: (row) => (
          <Badge variant="outline" className="font-mono text-[11px]">
            {row.entityType}
            {row.entityId ? `#${row.entityId}` : ''}
          </Badge>
        ),
      },
      {
        key: 'actor',
        header: 'Actor',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) =>
          row.actorId ? `User #${row.actorId} (${row.actorRole ?? 'unknown'})` : 'System',
      },
      {
        key: 'ip',
        header: 'IP',
        cellClassName: 'font-mono text-xs text-muted-foreground',
        cell: (row) => row.ipAddress ?? '—',
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader title="System Analytics & Audit" />

      {loadingAnalytics || !analytics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Registered Donors</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(analytics.donors.total)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(analytics.donors.activeAvailable)} available ·{' '}
                  {formatNumber(analytics.donors.verified)} ID verified
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Emergency Requests</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(analytics.requests.total)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(analytics.requests.open)} open ·{' '}
                  {formatNumber(analytics.requests.fulfilled)} fulfilled
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Hospital Inventory</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(analytics.inventory.availableUnits)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(analytics.donations.totalVerified)} verified donations
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Notifications & Safety</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(analytics.notifications.totalSent)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(analytics.notifications.totalFailed)} failed ·{' '}
                  {formatNumber(analytics.moderation.openReports)} open reports
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Donor Blood Group Distribution</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {BLOOD_GROUPS.map((bg) => {
                const count = analytics.donors.byBloodGroup[bg] ?? 0;
                const pct = Math.round((count / maxBloodCount) * 100);
                return (
                  <div key={bg} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">{bg}</span>
                      <span className="tabular-nums text-muted-foreground">{formatNumber(count)}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}

      <DataTable
        title="Immutable Audit Logs"
        subtitle="Append-only administrative and moderation activity trail."
        columns={auditColumns}
        data={auditLogs}
        rowKey={(row) => row.id}
        filters={
          <Select
            value={entityType}
            onValueChange={(v) => {
              setEntityType(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[165px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_ENTITIES}>All Entities</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="report">Report</SelectItem>
              <SelectItem value="blood_bank">Blood Bank</SelectItem>
              <SelectItem value="blood_inventory">Inventory</SelectItem>
              <SelectItem value="organization">Organization</SelectItem>
            </SelectContent>
          </Select>
        }
        isLoading={loadingAudit}
        isFetching={fetchingAudit}
        error={auditError ? getApiErrorMessage(auditError, 'Failed to load audit logs') : null}
        onRetry={() => void refetchAudit()}
        emptyTitle="No audit events recorded"
        emptyDescription="Administrative actions will be logged here automatically."
        pagination={
          pagination
            ? {
                page,
                pageSize,
                totalElements: pagination.total,
                totalPages: pagination.totalPages,
                onPageChange: setPage,
                onPageSizeChange: (next) => {
                  setPageSize(next);
                  setPage(0);
                },
              }
            : undefined
        }
      />
    </div>
  );
}
