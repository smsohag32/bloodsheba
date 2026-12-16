import { useMemo } from 'react';
import { IdCard, Power, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatDateTime, getApiErrorMessage } from '@/lib/utils';
import {
  useGetMyDonorProfileQuery,
  useListRequestsQuery,
  useRespondToRequestMutation,
  useUpdateAvailabilityMutation,
  type BloodRequestItem,
} from '@/store/api';

/** Donor-focused workspace highlighting eligibility, availability toggle, and matching SOS alerts. */
export function DonorDashboardPage() {
  const { data: profileRes, isLoading: loadingProfile } = useGetMyDonorProfileQuery();
  const profile = profileRes?.data.profile;

  const { data: reqRes, isLoading: loadingReqs, isFetching, refetch } = useListRequestsQuery(
    { bloodGroup: profile?.bloodGroup, page: 1, pageSize: 10 },
    { skip: !profile },
  );

  const [updateAvailability, { isLoading: toggling }] = useUpdateAvailabilityMutation();
  const [respond, { isLoading: responding }] = useRespondToRequestMutation();

  async function handleToggleAvailability() {
    if (!profile) return;
    try {
      await updateAvailability({ isAvailable: !profile.isAvailable }).unwrap();
      toast.success(profile.isAvailable ? 'Marked unavailable' : 'Marked available for requests');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update availability'));
    }
  }

  async function handleQuickAccept(uuid: string) {
    try {
      await respond({ uuid, action: 'accept', etaMinutes: 30 }).unwrap();
      toast.success('Accepted request — contact details unlocked');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not accept request'));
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
        header: 'Hospital',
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
          <Badge variant={row.urgency === 'critical' ? 'destructive' : 'warning'}>
            {row.urgency}
          </Badge>
        ),
      },
      {
        key: 'neededBy',
        header: 'Needed By',
        cellClassName: 'text-xs text-muted-foreground',
        cell: (row) => formatDateTime(row.requiredBy),
      },
      {
        key: 'action',
        header: '',
        cellClassName: 'text-right',
        cell: (row) => (
          <Button
            type="button"
            size="sm"
            disabled={responding || !profile?.eligibility.eligible}
            onClick={() => void handleQuickAccept(row.uuid)}
          >
            Accept
          </Button>
        ),
      },
    ],
    [responding, profile?.eligibility.eligible],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Donor Overview"
        actions={
          <>
            {profile ? (
              <Button
                type="button"
                variant={profile.isAvailable ? 'outline' : 'default'}
                size="sm"
                disabled={toggling}
                onClick={() => void handleToggleAvailability()}
              >
                <Power className="h-4 w-4" />
                {profile.isAvailable ? 'Pause Availability' : 'Go Available'}
              </Button>
            ) : null}
            <Button asChild size="sm" variant="outline">
              <Link to="/donor/card">
                <IdCard className="h-4 w-4" />
                ID Card
              </Link>
            </Button>
          </>
        }
      />

      {loadingProfile ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : !profile ? (
        <Alert variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Complete your donor profile to receive matching emergency alerts.</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/donor/profile">Create Donor Profile</Link>
            </Button>
          </div>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Blood Group & Availability</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge className="text-sm">{profile.bloodGroup}</Badge>
                  <Badge variant={profile.isAvailable ? 'success' : 'secondary'}>
                    {profile.isAvailable ? 'Available' : 'Paused'}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Eligibility</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant={profile.eligibility.eligible ? 'success' : 'warning'}>
                    <ShieldCheck className="h-3 w-3" />
                    {profile.eligibility.status}
                  </Badge>
                  {profile.eligibility.nextEligibleAt ? (
                    <span className="text-xs text-muted-foreground">
                      Next: {formatDate(profile.eligibility.nextEligibleAt)}
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Verified Donations</p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums">{profile.totalDonations}</p>
              </CardContent>
            </Card>
          </div>

          <DataTable
            title={`Matching ${profile.bloodGroup} Requests`}
            subtitle="Active emergency requests matching your blood group."
            columns={columns}
            data={reqRes?.data.items ?? []}
            rowKey={(row) => row.uuid}
            isLoading={loadingReqs}
            isFetching={isFetching}
            onRetry={() => void refetch()}
            emptyTitle="No matching urgent requests"
            emptyDescription="You will be alerted automatically when a nearby patient needs your blood group."
          />
        </>
      )}
    </div>
  );
}
