import { useMemo, useState } from 'react';
import { LocateFixed, Map as MapIcon, ShieldCheck, Table as TableIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { DonorMap } from '@/components/map/DonorMap';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  DEFAULT_BD_CENTER,
  SEARCH_RADII_KM,
  type BloodComponent,
} from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import { useSearchDonorsQuery, type PublicDonorCard } from '@/store/api';

const ALL_VALUE = '__all__';

/** Privacy-preserving donor discovery page supporting list and map views. */
export function DonorSearchPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  const [bloodGroup, setBloodGroup] = useState<string>(searchParams.get('bloodGroup') ?? ALL_VALUE);
  const [component, setComponent] = useState<BloodComponent>(
    (searchParams.get('component') as BloodComponent) || 'whole_blood',
  );
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(false);
  const [radiusKm, setRadiusKm] = useState<string>(searchParams.get('radiusKm') ?? ALL_VALUE);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [availableOnly, setAvailableOnly] = useState<boolean>(true);
  const [eligibleOnly, setEligibleOnly] = useState<boolean>(true);
  const [page, setPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(20);
  const [view, setView] = useState<'list' | 'map'>('list');

  const activeRadius = radiusKm !== ALL_VALUE ? Number(radiusKm) : undefined;
  const effectiveCenter = activeRadius ? (coords ?? DEFAULT_BD_CENTER) : coords;

  const { data, isLoading, isFetching, error, refetch } = useSearchDonorsQuery({
    bloodGroup: bloodGroup !== ALL_VALUE ? bloodGroup : undefined,
    component,
    includeCompatible,
    lat: effectiveCenter?.lat,
    lng: effectiveCenter?.lng,
    radiusKm: activeRadius,
    availableOnly,
    eligibleOnly,
    page: page + 1,
    pageSize,
  });

  const donors = data?.data.items ?? [];
  const pagination = data?.data.pagination;

  const activeFilterCount = [
    bloodGroup !== ALL_VALUE,
    includeCompatible,
    radiusKm !== ALL_VALUE,
    !availableOnly,
    !eligibleOnly,
  ].filter(Boolean).length;

  function clearFilters() {
    setBloodGroup(ALL_VALUE);
    setComponent('whole_blood');
    setIncludeCompatible(false);
    setRadiusKm(ALL_VALUE);
    setAvailableOnly(true);
    setEligibleOnly(true);
    setPage(0);
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (radiusKm === ALL_VALUE) setRadiusKm('10');
        toast.success('Using your current location for distance sorting');
      },
      () => {
        toast.error('Location permission denied. Using Dhaka default center.');
        setCoords(DEFAULT_BD_CENTER);
      },
    );
  }

  const columns = useMemo<DataTableColumn<PublicDonorCard>[]>(
    () => [
      {
        key: 'bloodGroup',
        header: 'Blood Group',
        cell: (row) => (
          <div className="flex items-center gap-1.5">
            <Badge>{row.bloodGroup}</Badge>
            {!row.isExactMatch ? <Badge variant="warning">Compatible</Badge> : null}
          </div>
        ),
      },
      {
        key: 'donor',
        header: 'Donor',
        cell: (row) => (
          <div>
            <p className="font-medium text-foreground">{row.fullName}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{row.maskedPhone}</p>
          </div>
        ),
      },
      {
        key: 'badges',
        header: 'Trust & Badges',
        cell: (row) => (
          <div className="flex flex-wrap gap-1">
            {row.badges.phoneVerified ? (
              <Badge variant="success">
                <ShieldCheck className="h-3 w-3" /> Phone
              </Badge>
            ) : null}
            {row.badges.idVerified ? <Badge variant="success">ID Verified</Badge> : null}
            {row.badges.regularDonor ? <Badge variant="secondary">Regular</Badge> : null}
            {!row.badges.phoneVerified && !row.badges.idVerified ? (
              <span className="text-xs text-muted-foreground">Standard</span>
            ) : null}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => (
          <Badge variant={row.isAvailable && row.eligibilityStatus === 'eligible' ? 'success' : 'secondary'}>
            {row.isAvailable ? row.eligibilityStatus : 'unavailable'}
          </Badge>
        ),
      },
      {
        key: 'distance',
        header: 'Distance',
        cellClassName: 'tabular-nums text-muted-foreground',
        cell: (row) => (row.distanceKm !== null ? `~${row.distanceKm} km` : '—'),
      },
      {
        key: 'donations',
        header: 'Donations',
        cellClassName: 'tabular-nums',
        cell: (row) => row.totalDonations,
      },
    ],
    [],
  );

  const filterControls = (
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
        value={component}
        onValueChange={(v) => {
          setComponent(v as BloodComponent);
          setPage(0);
        }}
      >
        <SelectTrigger className="w-[140px]">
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

      <Select
        value={radiusKm}
        onValueChange={(v) => {
          setRadiusKm(v);
          setPage(0);
        }}
      >
        <SelectTrigger className="w-[130px]">
          <SelectValue placeholder="Radius" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Any distance</SelectItem>
          {SEARCH_RADII_KM.map((km) => (
            <SelectItem key={km} value={String(km)}>
              Within {km} km
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5">
        <Checkbox
          id="include-compatible"
          checked={includeCompatible}
          onCheckedChange={(checked) => {
            setIncludeCompatible(checked === true);
            setPage(0);
          }}
        />
        <Label htmlFor="include-compatible" className="text-xs font-normal cursor-pointer">
          Include compatible
        </Label>
      </div>
    </>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Find Blood Donors"
        actions={
          <Button type="button" variant="outline" size="sm" onClick={handleLocateMe}>
            <LocateFixed className="h-4 w-4" />
            Use my location
          </Button>
        }
      />

      {includeCompatible ? (
        <Alert variant="warning">{t('disclaimer')}</Alert>
      ) : null}

      <Tabs value={view} onValueChange={(v) => setView(v as 'list' | 'map')}>
        <div className="mb-3 flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="list">
              <TableIcon className="mr-1.5 h-3.5 w-3.5" />
              List View
            </TabsTrigger>
            <TabsTrigger value="map">
              <MapIcon className="mr-1.5 h-3.5 w-3.5" />
              Map View
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="list">
          <DataTable
            columns={columns}
            data={donors}
            rowKey={(row) => row.donorUuid}
            filters={filterControls}
            activeFilterCount={activeFilterCount}
            onClearFilters={clearFilters}
            isLoading={isLoading}
            isFetching={isFetching}
            error={error ? getApiErrorMessage(error, 'Failed to load donors') : null}
            onRetry={() => void refetch()}
            emptyTitle="No matching donors found"
            emptyDescription="Try enabling compatible blood groups or expanding your search radius."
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
        </TabsContent>

        <TabsContent value="map" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
            {filterControls}
          </div>
          <DonorMap donors={donors} center={effectiveCenter} radiusKm={activeRadius} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
