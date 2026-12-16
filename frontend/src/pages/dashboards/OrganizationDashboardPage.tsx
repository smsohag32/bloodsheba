import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, QrCode, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useCheckinCampDonorMutation,
  useEndorseOrgMemberMutation,
  useImportOrgDonorsCsvMutation,
  useListCampsQuery,
  useListOrganizationsQuery,
  useListOrgMembersQuery,
  type BloodCampItem,
  type OrganizationMemberItem,
} from '@/store/api';

/**
 * Organization & University Blood Club console covering member rosters,
 * Club Endorsement badges, CSV bulk donor import, and camp QR check-in.
 */
export function OrganizationDashboardPage() {
  const { data: orgsRes } = useListOrganizationsQuery();
  const orgs = orgsRes?.data.items ?? [];

  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'fullName,phone,bloodGroup,memberCode\nRahim Uddin,01712345678,O+,CLUB-001',
  );
  const [importSummary, setImportSummary] = useState<{
    totalRows: number;
    importedCount: number;
    duplicateCount: number;
    errorCount: number;
    errors: Array<{ rowNumber: number; errors: string[] }>;
  } | null>(null);

  const [checkinCamp, setCheckinCamp] = useState<BloodCampItem | null>(null);
  const [checkinToken, setCheckinToken] = useState('');

  useEffect(() => {
    if (!selectedOrgId && orgs.length > 0) {
      setSelectedOrgId(orgs[0]!.id);
    }
  }, [orgs, selectedOrgId]);

  const activeOrg = orgs.find((o) => o.id === selectedOrgId) ?? null;

  const {
    data: membersRes,
    isLoading: loadingMembers,
    isFetching: fetchingMembers,
    error: membersError,
    refetch: refetchMembers,
  } = useListOrgMembersQuery(selectedOrgId ?? 0, { skip: !selectedOrgId });

  const { data: campsRes, isLoading: loadingCamps, refetch: refetchCamps } = useListCampsQuery();

  const [endorseMember, { isLoading: endorsing }] = useEndorseOrgMemberMutation();
  const [importCsv, { isLoading: importing }] = useImportOrgDonorsCsvMutation();
  const [checkinDonor, { isLoading: checkingIn }] = useCheckinCampDonorMutation();

  const members = membersRes?.data.items ?? [];
  const orgCamps = (campsRes?.data.items ?? []).filter(
    (c) => !selectedOrgId || c.organizationId === selectedOrgId,
  );

  async function handleEndorse(userId: number) {
    if (!selectedOrgId) return;
    try {
      await endorseMember({ organizationId: selectedOrgId, userId }).unwrap();
      toast.success('Member endorsed with Club Endorsed badge');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to endorse member'));
    }
  }

  async function handleImportCsv(e: FormEvent) {
    e.preventDefault();
    if (!selectedOrgId) return;
    try {
      const res = await importCsv({ organizationId: selectedOrgId, csv: csvText }).unwrap();
      setImportSummary(res.data);
      toast.success(`Imported ${res.data.importedCount} donor(s)`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'CSV import failed'));
    }
  }

  async function handleQrCheckin(e: FormEvent) {
    e.preventDefault();
    if (!checkinCamp || !checkinToken.trim()) return;
    try {
      const res = await checkinDonor({
        uuid: checkinCamp.uuid,
        checkinToken: checkinToken.trim(),
      }).unwrap();
      toast.success(`${res.data.attendee.fullName} checked in`);
      setCheckinToken('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid or already-used check-in token'));
    }
  }

  const memberColumns = useMemo<DataTableColumn<OrganizationMemberItem>[]>(
    () => [
      {
        key: 'name',
        header: 'Member',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.fullName}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{row.phone}</p>
          </div>
        ),
      },
      {
        key: 'role',
        header: 'Role',
        cell: (row) => <Badge variant="secondary">{row.role}</Badge>,
      },
      {
        key: 'code',
        header: 'Member ID',
        cellClassName: 'font-mono text-xs text-muted-foreground',
        cell: (row) => row.memberCode ?? '—',
      },
      {
        key: 'endorsement',
        header: 'Endorsement',
        cell: (row) =>
          row.endorsedAt ? (
            <Badge variant="success">
              <Award className="h-3 w-3" /> Club Endorsed
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">Pending</span>
          ),
      },
      {
        key: 'actions',
        header: '',
        cellClassName: 'text-right',
        cell: (row) =>
          !row.endorsedAt ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={endorsing}
              onClick={() => void handleEndorse(row.userId)}
            >
              Endorse
            </Button>
          ) : null,
      },
    ],
    [endorsing, selectedOrgId],
  );

  const campColumns = useMemo<DataTableColumn<BloodCampItem>[]>(
    () => [
      {
        key: 'title',
        header: 'Campaign',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.title}</p>
            <p className="text-xs text-muted-foreground">{row.venueName}</p>
          </div>
        ),
      },
      {
        key: 'schedule',
        header: 'Schedule',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => formatDateTime(row.startsAt),
      },
      {
        key: 'target',
        header: 'Target',
        cellClassName: 'tabular-nums',
        cell: (row) => (row.targetDonors ? `${row.targetDonors} donors` : '—'),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => <Badge variant="secondary">{row.status}</Badge>,
      },
      {
        key: 'checkin',
        header: '',
        cellClassName: 'text-right',
        cell: (row) => (
          <Button type="button" size="sm" variant="outline" onClick={() => setCheckinCamp(row)}>
            <QrCode className="h-3.5 w-3.5" />
            QR Check-In
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization & Club Portal"
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!selectedOrgId}
            onClick={() => {
              setImportSummary(null);
              setImportOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Bulk CSV Import
          </Button>
        }
      />

      {orgs.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={selectedOrgId ? String(selectedOrgId) : undefined}
            onValueChange={(v) => setSelectedOrgId(Number(v))}
          >
            <SelectTrigger className="w-[260px]">
              <SelectValue placeholder="Select organization" />
            </SelectTrigger>
            <SelectContent>
              {orgs.map((org) => (
                <SelectItem key={org.id} value={String(org.id)}>
                  {org.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {activeOrg ? (
            <Badge variant="outline" className="font-mono text-xs">
              /org/{activeOrg.slug}
            </Badge>
          ) : null}
        </div>
      ) : null}

      <Tabs defaultValue="roster">
        <TabsList>
          <TabsTrigger value="roster">Donor Roster</TabsTrigger>
          <TabsTrigger value="camps">Blood Camps</TabsTrigger>
        </TabsList>

        <TabsContent value="roster" className="mt-4">
          <DataTable
            columns={memberColumns}
            data={members}
            rowKey={(row) => row.id}
            isLoading={loadingMembers}
            isFetching={fetchingMembers}
            error={
              membersError
                ? getApiErrorMessage(membersError, 'Organization membership required to view roster')
                : null
            }
            onRetry={() => void refetchMembers()}
            emptyTitle="No members in roster yet"
            emptyDescription="Import donors via CSV or add members to manage endorsements."
          />
        </TabsContent>

        <TabsContent value="camps" className="mt-4">
          <DataTable
            columns={campColumns}
            data={orgCamps}
            rowKey={(row) => row.uuid}
            isLoading={loadingCamps}
            onRetry={() => void refetchCamps()}
            emptyTitle="No active blood camps"
            emptyDescription="Published blood donation drives appear here for QR check-in."
          />
        </TabsContent>
      </Tabs>

      <Sheet open={importOpen} onOpenChange={setImportOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Bulk Import Donors (CSV)</SheetTitle>
            <SheetDescription>
              Duplicates and malformed rows are detected automatically without aborting valid rows.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleImportCsv} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="csv-input">CSV Data</Label>
              <Textarea
                id="csv-input"
                rows={8}
                className="font-mono text-xs"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
            </div>

            {importSummary ? (
              <Alert variant={importSummary.errorCount > 0 ? 'warning' : 'default'}>
                <p className="font-medium">
                  Imported {importSummary.importedCount} of {importSummary.totalRows} rows ·{' '}
                  {importSummary.duplicateCount} duplicate(s) · {importSummary.errorCount} error(s)
                </p>
                {importSummary.errors.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs">
                    {importSummary.errors.slice(0, 5).map((e) => (
                      <li key={e.rowNumber}>
                        Row {e.rowNumber}: {e.errors.join(', ')}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Alert>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
                Close
              </Button>
              <Button type="submit" disabled={importing}>
                {importing ? 'Importing...' : 'Run Import'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={Boolean(checkinCamp)} onOpenChange={(open) => !open && setCheckinCamp(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>QR Camp Check-In</SheetTitle>
            <SheetDescription>
              Paste or scan the donor&apos;s opaque check-in UUID token for {checkinCamp?.title}.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleQrCheckin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-token">Check-In Token (UUID)</Label>
              <Input
                id="checkin-token"
                required
                value={checkinToken}
                onChange={(e) => setCheckinToken(e.target.value)}
                placeholder="Paste scanned UUID token"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCheckinCamp(null)}>
                Close
              </Button>
              <Button type="submit" disabled={checkingIn}>
                {checkingIn ? 'Checking in...' : 'Check In Attendee'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
