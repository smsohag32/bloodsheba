import { useMemo, useState, type FormEvent } from 'react';
import { Ban, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useListReportsQuery,
  useSuspendUserMutation,
  useUpdateReportMutation,
  useVerifyUserIdMutation,
  type ReportItem,
} from '@/store/api';

const ALL_STATUS = '__all__';

/** Moderation & verification officer queue for handling reports, ID checks, and suspensions. */
export function ModeratorDashboardPage() {
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [decision, setDecision] = useState<'under_review' | 'resolved' | 'dismissed'>('resolved');
  const [resolutionNote, setResolutionNote] = useState('');

  const [actionSheet, setActionSheet] = useState<'verify' | 'suspend' | null>(null);
  const [targetUserId, setTargetUserId] = useState('');
  const [suspendReason, setSuspendReason] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useListReportsQuery({
    status: statusFilter !== ALL_STATUS ? statusFilter : undefined,
    page: page + 1,
    pageSize,
  });

  const [updateReport, { isLoading: savingReport }] = useUpdateReportMutation();
  const [verifyUser, { isLoading: verifying }] = useVerifyUserIdMutation();
  const [suspendUser, { isLoading: suspending }] = useSuspendUserMutation();

  const reports = data?.data.items ?? [];
  const pagination = data?.data.pagination;

  async function handleReportSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedReport) return;
    try {
      await updateReport({
        id: selectedReport.id,
        status: decision,
        resolutionNote: resolutionNote.trim() || undefined,
      }).unwrap();
      toast.success('Report status updated');
      setSelectedReport(null);
      setResolutionNote('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update report'));
    }
  }

  async function handleVerifyUser(e: FormEvent) {
    e.preventDefault();
    const id = Number.parseInt(targetUserId, 10);
    if (!Number.isInteger(id) || id <= 0) return;
    try {
      await verifyUser(id).unwrap();
      toast.success(`User #${id} marked ID Verified`);
      setTargetUserId('');
      setActionSheet(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Verification failed'));
    }
  }

  async function handleSuspendUser(e: FormEvent) {
    e.preventDefault();
    const id = Number.parseInt(targetUserId, 10);
    if (!Number.isInteger(id) || id <= 0) return;
    try {
      await suspendUser({ userId: id, reason: suspendReason.trim() }).unwrap();
      toast.success(`User #${id} suspended and active sessions revoked`);
      setTargetUserId('');
      setSuspendReason('');
      setActionSheet(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Suspension failed'));
    }
  }

  const columns = useMemo<DataTableColumn<ReportItem>[]>(
    () => [
      {
        key: 'id',
        header: 'ID',
        cellClassName: 'font-mono text-xs text-muted-foreground',
        cell: (row) => `#${row.id}`,
      },
      {
        key: 'reason',
        header: 'Reason & Target',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.reason.replace('_', ' ')}</p>
            <p className="text-xs text-muted-foreground">
              {row.targetType} #{row.targetId}
              {row.reportedUserId ? ` · User #${row.reportedUserId}` : ''}
            </p>
          </div>
        ),
      },
      {
        key: 'description',
        header: 'Details',
        cellClassName: 'max-w-xs truncate text-xs text-muted-foreground',
        cell: (row) => row.description ?? '—',
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => (
          <Badge
            variant={
              row.status === 'resolved'
                ? 'success'
                : row.status === 'open'
                  ? 'destructive'
                  : 'secondary'
            }
          >
            {row.status.replace('_', ' ')}
          </Badge>
        ),
      },
      {
        key: 'created',
        header: 'Submitted',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => formatDateTime(row.createdAt),
      },
      {
        key: 'action',
        header: '',
        cellClassName: 'text-right',
        cell: (row) => (
          <Button type="button" size="sm" variant="outline" onClick={() => setSelectedReport(row)}>
            Review
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Moderation & Trust Queue"
        actions={
          <>
            <Button type="button" size="sm" variant="outline" onClick={() => setActionSheet('verify')}>
              <ShieldCheck className="h-4 w-4" />
              Verify User ID
            </Button>
            <Button type="button" size="sm" variant="destructive" onClick={() => setActionSheet('suspend')}>
              <Ban className="h-4 w-4" />
              Suspend Account
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={reports}
        rowKey={(row) => row.id}
        filters={
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="under_review">Under Review</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="dismissed">Dismissed</SelectItem>
            </SelectContent>
          </Select>
        }
        isLoading={isLoading}
        isFetching={isFetching}
        error={error ? getApiErrorMessage(error, 'Failed to load moderation queue') : null}
        onRetry={() => void refetch()}
        emptyTitle="Moderation queue is clear"
        emptyDescription="No reports match the current status filter."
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

      <Sheet open={Boolean(selectedReport)} onOpenChange={(open) => !open && setSelectedReport(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Review Report #{selectedReport?.id}</SheetTitle>
            <SheetDescription>Every moderation decision is recorded in the immutable audit trail.</SheetDescription>
          </SheetHeader>
          {selectedReport ? (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div className="rounded-md border border-border bg-muted/30 p-4 text-sm space-y-1">
                <p className="font-medium">{selectedReport.reason.replace('_', ' ')}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedReport.description ?? 'No additional description provided.'}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Decision</Label>
                <Select
                  value={decision}
                  onValueChange={(v) => setDecision(v as 'under_review' | 'resolved' | 'dismissed')}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="under_review">Mark Under Review</SelectItem>
                    <SelectItem value="resolved">Resolve</SelectItem>
                    <SelectItem value="dismissed">Dismiss</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="res-note">Resolution Note</Label>
                <Textarea
                  id="res-note"
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Summarize verification or enforcement action taken"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSelectedReport(null)}>Cancel</Button>
                <Button type="submit" disabled={savingReport}>
                  {savingReport ? 'Saving...' : 'Save Decision'}
                </Button>
              </div>
            </form>
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={actionSheet === 'verify'} onOpenChange={(open) => !open && setActionSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Verify User Identity</SheetTitle>
            <SheetDescription>Grant the ID Verified badge after reviewing submitted documents.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleVerifyUser} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="verify-uid">User ID</Label>
              <Input
                id="verify-uid"
                type="number"
                required
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActionSheet(null)}>Cancel</Button>
              <Button type="submit" disabled={verifying}>{verifying ? 'Verifying...' : 'Confirm ID Verification'}</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={actionSheet === 'suspend'} onOpenChange={(open) => !open && setActionSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Suspend Fraudulent Account</SheetTitle>
            <SheetDescription>Immediately blocks sign-in and revokes all active refresh sessions.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSuspendUser} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="suspend-uid">User ID</Label>
              <Input
                id="suspend-uid"
                type="number"
                required
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="suspend-reason">Reason</Label>
              <Textarea
                id="suspend-reason"
                required
                minLength={5}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Confirmed fake number or broker activity"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActionSheet(null)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={suspending}>
                {suspending ? 'Suspending...' : 'Suspend Account'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
