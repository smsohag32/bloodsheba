import { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquare, Siren, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { RequestChatSheet } from '@/components/chat/RequestChatSheet';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useCancelRequestMutation,
  useGetRequestByUuidQuery,
  useListRequestsQuery,
  useUpdateResponseStatusMutation,
  type BloodRequestItem,
} from '@/store/api';

/** Requester workspace for tracking live donor responses, ETAs, masked chat, and completion. */
export function RequesterDashboardPage() {
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [chatResponseId, setChatResponseId] = useState<number | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useListRequestsQuery({
    page: 1,
    pageSize: 20,
  });

  const { data: detailRes, isLoading: loadingDetail } = useGetRequestByUuidQuery(
    selectedUuid ?? '',
    { skip: !selectedUuid },
  );

  const [updateStatus, { isLoading: updating }] = useUpdateResponseStatusMutation();
  const [cancelRequest, { isLoading: cancelling }] = useCancelRequestMutation();

  const detail = detailRes?.data.request;

  async function handleConfirmDonated(uuid: string, responseId: number) {
    try {
      await updateStatus({ uuid, responseId, status: 'donated' }).unwrap();
      toast.success('Donation confirmed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not confirm donation'));
    }
  }

  async function handleCancel(uuid: string) {
    try {
      await cancelRequest({ uuid, reason: 'Cancelled by requester' }).unwrap();
      toast.success('Request cancelled');
      setSelectedUuid(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not cancel request'));
    }
  }

  const columns = useMemo<DataTableColumn<BloodRequestItem>[]>(
    () => [
      {
        key: 'blood',
        header: 'Blood',
        cell: (row) => <Badge>{row.bloodGroup}</Badge>,
      },
      {
        key: 'hospital',
        header: 'Hospital & Patient',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.hospitalName}</p>
            <p className="text-xs text-muted-foreground">{row.patientName}</p>
          </div>
        ),
      },
      {
        key: 'progress',
        header: 'Fulfillment',
        cellClassName: 'tabular-nums',
        cell: (row) => `${row.unitsFulfilled} / ${row.unitsRequired} units`,
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => (
          <Badge variant={row.status === 'fulfilled' ? 'success' : 'secondary'}>
            {row.status.replace('_', ' ')}
          </Badge>
        ),
      },
      {
        key: 'tier',
        header: 'Escalation',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => `Tier ${row.escalationTier}`,
      },
      {
        key: 'action',
        header: '',
        cellClassName: 'text-right',
        cell: (row) => (
          <Button type="button" size="sm" variant="outline" onClick={() => setSelectedUuid(row.uuid)}>
            Track Responses
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Requester Console"
        actions={
          <Button asChild size="sm">
            <Link to="/sos">
              <Siren className="h-4 w-4" />
              New SOS Request
            </Link>
          </Button>
        }
      />

      <DataTable
        title="Emergency Requests"
        subtitle="Select a request to monitor donor ETAs, open private chat, or confirm donation."
        columns={columns}
        data={data?.data.items ?? []}
        rowKey={(row) => row.uuid}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error ? getApiErrorMessage(error, 'Failed to load requests') : null}
        onRetry={() => void refetch()}
        emptyTitle="No active requests"
        emptyDescription="Create an SOS request when blood is urgently needed."
      />

      <Sheet open={Boolean(selectedUuid)} onOpenChange={(open) => !open && setSelectedUuid(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Live Donor Responses</SheetTitle>
            <SheetDescription>
              Coordinate directly with accepted donors and confirm once donation completes.
            </SheetDescription>
          </SheetHeader>

          {loadingDetail || !detail ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border border-border bg-muted/30 p-4 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge>{detail.bloodGroup}</Badge>
                    <Badge variant="outline">{detail.status.replace('_', ' ')}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {detail.unitsFulfilled}/{detail.unitsRequired} units
                  </span>
                </div>
                <p className="font-medium text-foreground">{detail.hospitalName}</p>
                <p className="text-xs text-muted-foreground">
                  Needed by {formatDateTime(detail.requiredBy)}
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold">Responding Donors</h3>
                {(detail.responses ?? []).length === 0 ? (
                  <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No donors have accepted yet. Multi-tier escalation continues automatically.
                  </p>
                ) : (
                  (detail.responses ?? []).map((resp) => (
                    <div
                      key={resp.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">{resp.donorName}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {resp.contactPhone} · Status: {resp.status.replace('_', ' ')}
                          {resp.etaMinutes ? ` · ETA ~${resp.etaMinutes}m` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setChatResponseId(resp.id)}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Chat
                        </Button>
                        {resp.status !== 'donated' && resp.status !== 'declined' ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={updating}
                            onClick={() => void handleConfirmDonated(detail.uuid, resp.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm Donated
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {detail.status === 'open' || detail.status === 'donor_assigned' ? (
                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={cancelling}
                    onClick={() => void handleCancel(detail.uuid)}
                  >
                    <XCircle className="h-4 w-4" />
                    Cancel Request
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <RequestChatSheet
        responseId={chatResponseId}
        title={detail ? `Chat · ${detail.hospitalName}` : undefined}
        onClose={() => setChatResponseId(null)}
      />
    </div>
  );
}
