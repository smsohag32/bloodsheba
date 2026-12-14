import { useMemo, useState, type FormEvent } from 'react';
import { Download, Plus } from 'lucide-react';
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
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
} from '@/lib/constants';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import {
  useListMyDonationsQuery,
  useLogDonationMutation,
  type DonationLogItem,
} from '@/store/api';
import { useAppSelector } from '@/store/hooks';

/** Donor donation history table with slide-over logging form and PDF certificate download. */
export function DonationHistoryPage() {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const { data, isLoading, isFetching, error, refetch } = useListMyDonationsQuery();
  const [logDonation, { isLoading: submitting }] = useLogDonationMutation();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('whole_blood');
  const [donatedAt, setDonatedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [locationName, setLocationName] = useState('');

  const items = data?.data.items ?? [];

  async function handleLogSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await logDonation({
        bloodGroup,
        component,
        donatedAt: new Date(donatedAt).toISOString(),
        locationName: locationName.trim() || undefined,
      }).unwrap();
      toast.success('Donation logged and submitted for verification');
      setSheetOpen(false);
      setLocationName('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not log donation'));
    }
  }

  /** Fetches the authenticated PDF stream and triggers a browser file download. */
  async function handleDownloadCertificate(donationUuid: string) {
    try {
      const res = await fetch(`/api/v1/documents/certificates/${donationUuid}.pdf`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Unable to download certificate');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bloodsheba-certificate-${donationUuid.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Certificate download failed');
    }
  }

  const columns = useMemo<DataTableColumn<DonationLogItem>[]>(
    () => [
      {
        key: 'date',
        header: 'Date',
        cellClassName: 'tabular-nums',
        cell: (row) => formatDate(row.donatedAt),
      },
      {
        key: 'blood',
        header: 'Blood & Component',
        cell: (row) => (
          <div className="flex items-center gap-2">
            <Badge>{row.bloodGroup}</Badge>
            <span className="text-xs text-muted-foreground">{row.component.replace('_', ' ')}</span>
          </div>
        ),
      },
      {
        key: 'location',
        header: 'Hospital / Camp',
        cell: (row) => row.locationName ?? '—',
      },
      {
        key: 'status',
        header: 'Verification',
        cell: (row) => (
          <Badge
            variant={
              row.verificationStatus === 'verified'
                ? 'success'
                : row.verificationStatus === 'rejected'
                  ? 'destructive'
                  : 'warning'
            }
          >
            {row.verificationStatus}
          </Badge>
        ),
      },
      {
        key: 'nextEligible',
        header: 'Next Eligible',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => formatDate(row.nextEligibleAt),
      },
      {
        key: 'certificate',
        header: 'Certificate',
        cellClassName: 'text-right',
        cell: (row) =>
          row.verificationStatus === 'verified' ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleDownloadCertificate(row.uuid)}
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Pending</span>
          ),
      },
    ],
    [accessToken],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Donation History"
        actions={
          <Button type="button" size="sm" onClick={() => setSheetOpen(true)}>
            <Plus className="h-4 w-4" />
            Log Donation
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={items}
        rowKey={(row) => row.uuid}
        isLoading={isLoading}
        isFetching={isFetching}
        error={error ? getApiErrorMessage(error, 'Failed to load donation history') : null}
        onRetry={() => void refetch()}
        emptyTitle="No donations logged yet"
        emptyDescription="Record your blood donations to track cooldown eligibility and earn verified certificates."
      />

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Log a Blood Donation</SheetTitle>
            <SheetDescription>
              Once verified by a hospital manager or moderator, your cooldown and certificate will activate automatically.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleLogSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="log-blood">Blood Group</Label>
                <Select value={bloodGroup} onValueChange={(v) => setBloodGroup(v as BloodGroup)}>
                  <SelectTrigger id="log-blood">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BLOOD_GROUPS.map((bg) => (
                      <SelectItem key={bg} value={bg}>
                        {bg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="log-component">Component</Label>
                <Select
                  value={component}
                  onValueChange={(v) => setComponent(v as BloodComponent)}
                >
                  <SelectTrigger id="log-component">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BLOOD_COMPONENTS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-date">Donation Date</Label>
              <Input
                id="log-date"
                type="date"
                required
                value={donatedAt}
                onChange={(e) => setDonatedAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-location">Hospital or Blood Camp</Label>
              <Input
                id="log-location"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g. Dhaka Medical College Blood Bank"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Donation'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
