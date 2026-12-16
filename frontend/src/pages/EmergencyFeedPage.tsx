import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Phone, Siren } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
import { BLOOD_GROUPS, URGENCY_LEVELS } from '@/lib/constants';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useListRequestsQuery,
  useRespondToRequestMutation,
  type BloodRequestItem,
} from '@/store/api';
import { useAppSelector } from '@/store/hooks';

const ALL_VALUE = '__all__';

/** Filterable live emergency blood request feed with donor acceptance drawer. */
export function EmergencyFeedPage() {
  const user = useAppSelector((s) => s.auth.user);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [bloodGroup, setBloodGroup] = useState<string>(ALL_VALUE);
  const [urgency, setUrgency] = useState<string>(ALL_VALUE);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const [selectedRequest, setSelectedRequest] = useState<BloodRequestItem | null>(null);
  const [etaMinutes, setEtaMinutes] = useState('30');

  const { data, isLoading, isFetching, error, refetch } = useListRequestsQuery({
    bloodGroup: bloodGroup !== ALL_VALUE ? bloodGroup : undefined,
    urgency: urgency !== ALL_VALUE ? urgency : undefined,
    page: page + 1,
    pageSize,
  });

  const [respond, { isLoading: responding }] = useRespondToRequestMutation();

  const requests = data?.data.items ?? [];
  const pagination = data?.data.pagination;
  const activeFilterCount = [bloodGroup !== ALL_VALUE, urgency !== ALL_VALUE].filter(Boolean).length;

  // Auto-open the respond drawer when arriving from the landing page (?respond=<uuid>).
  const respondParam = searchParams.get('respond');
  useEffect(() => {
    if (!respondParam || requests.length === 0) return;
    const target = requests.find((r) => r.uuid === respondParam);
    if (!target) return;
    if (!user) {
      navigate('/login', { state: { from: `/requests?respond=${respondParam}` } });
      return;
    }
    setSelectedRequest(target);
    setSearchParams({}, { replace: true });
  }, [respondParam, requests, user, navigate, setSearchParams]);

  async function handleAcceptSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      const parsedEta = Number.parseInt(etaMinutes, 10);
      await respond({
        uuid: selectedRequest.uuid,
        action: 'accept',
        etaMinutes: Number.isFinite(parsedEta) && parsedEta > 0 ? parsedEta : undefined,
      }).unwrap();
      toast.success('Response recorded. Contact details are now unlocked for coordination.');
      setSelectedRequest(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to accept request'));
    }
  }

  const columns = useMemo<DataTableColumn<BloodRequestItem>[]>(
    () => [
      {
        key: 'blood',
        header: 'Blood',
        cell: (row) => (
          <div className="flex items-center gap-1.5">
            <Badge>{row.bloodGroup}</Badge>
            <span className="text-xs text-muted-foreground">{row.component.replace('_', ' ')}</span>
          </div>
        ),
      },
      {
        key: 'hospital',
        header: 'Hospital & Patient',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.hospitalName}</p>
            <p className="text-xs text-muted-foreground">Patient: {row.patientName}</p>
          </div>
        ),
      },
      {
        key: 'urgency',
        header: 'Urgency',
        cell: (row) => (
          <Badge
            variant={
              row.urgency === 'critical'
                ? 'destructive'
                : row.urgency === 'urgent'
                  ? 'warning'
                  : 'secondary'
            }
          >
            {row.urgency}
          </Badge>
        ),
      },
      {
        key: 'units',
        header: 'Units',
        cellClassName: 'tabular-nums',
        cell: (row) => `${row.unitsFulfilled} / ${row.unitsRequired}`,
      },
      {
        key: 'requiredBy',
        header: 'Needed By',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => formatDateTime(row.requiredBy),
      },
      {
        key: 'contact',
        header: 'Contact',
        cellClassName: 'text-xs tabular-nums',
        cell: (row) => (
          <span className="inline-flex items-center gap-1">
            <Phone className="h-3 w-3 text-muted-foreground" />
            {row.contactPhone}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        cellClassName: 'text-right',
        cell: (row) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              if (!user) {
                navigate('/login', { state: { from: '/requests' } });
                return;
              }
              setSelectedRequest(row);
            }}
          >
            Respond
          </Button>
        ),
      },
    ],
    [user, navigate],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Emergency Blood Requests"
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
        columns={columns}
        data={requests}
        rowKey={(row) => row.uuid}
        activeFilterCount={activeFilterCount}
        onClearFilters={() => {
          setBloodGroup(ALL_VALUE);
          setUrgency(ALL_VALUE);
          setPage(0);
        }}
        filters={
          <>
            <Select
              value={bloodGroup}
              onValueChange={(v) => {
                setBloodGroup(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-[125px]">
                <SelectValue placeholder="Blood Group" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>All Groups</SelectItem>
                {BLOOD_GROUPS.map((bg) => (
                  <SelectItem key={bg} value={bg}>
                    {bg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={urgency}
              onValueChange={(v) => {
                setUrgency(v);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-[155px]">
                <SelectValue placeholder="Urgency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>All Urgency</SelectItem>
                {URGENCY_LEVELS.map((u) => (
                  <SelectItem key={u.value} value={u.value}>
                    {u.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        isLoading={isLoading}
        isFetching={isFetching}
        error={error ? getApiErrorMessage(error, 'Failed to load requests') : null}
        onRetry={() => void refetch()}
        emptyTitle="No active emergency requests"
        emptyDescription="When a patient or hospital broadcasts an SOS request, it appears here."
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

      <Sheet open={Boolean(selectedRequest)} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Respond to Emergency Request</SheetTitle>
            <SheetDescription>
              Accepting reveals the requester&apos;s contact number and opens a private request chat.
            </SheetDescription>
          </SheetHeader>

          {selectedRequest ? (
            <form onSubmit={handleAcceptSubmit} className="space-y-4">
              <div className="rounded-md border border-border bg-muted/30 p-4 text-sm space-y-1.5">
                <div className="flex items-center gap-2">
                  <Badge>{selectedRequest.bloodGroup}</Badge>
                  <Badge variant={selectedRequest.urgency === 'critical' ? 'destructive' : 'warning'}>
                    {selectedRequest.urgency}
                  </Badge>
                </div>
                <p className="font-medium text-foreground">{selectedRequest.hospitalName}</p>
                <p className="text-xs text-muted-foreground">
                  Patient: {selectedRequest.patientName} · Needed by {formatDateTime(selectedRequest.requiredBy)}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="eta-minutes">Estimated arrival time (minutes)</Label>
                <Input
                  id="eta-minutes"
                  type="number"
                  min={5}
                  max={720}
                  value={etaMinutes}
                  onChange={(e) => setEtaMinutes(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setSelectedRequest(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={responding}>
                  {responding ? 'Confirming...' : 'Accept & Share ETA'}
                </Button>
              </div>
            </form>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
