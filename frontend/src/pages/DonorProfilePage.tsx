import { useEffect, useState, type FormEvent } from 'react';
import { LocateFixed, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { BLOOD_GROUPS, DEFAULT_BD_CENTER, type BloodGroup } from '@/lib/constants';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import { useGetMyDonorProfileQuery, useUpsertMyDonorProfileMutation } from '@/store/api';
import { useAppSelector } from '@/store/hooks';

/** Donor self-profile management with live eligibility readout and privacy controls. */
export function DonorProfilePage() {
  const user = useAppSelector((s) => s.auth.user);
  const { data, isLoading } = useGetMyDonorProfileQuery();
  const [saveProfile, { isLoading: saving }] = useUpsertMyDonorProfileMutation();

  const profile = data?.data.profile;

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [weightKg, setWeightKg] = useState('65');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_BD_CENTER.lat,
    lng: DEFAULT_BD_CENTER.lng,
  });
  const [isAvailable, setIsAvailable] = useState(true);
  const [showOnMap, setShowOnMap] = useState(true);
  const [allowEmergencySms, setAllowEmergencySms] = useState(true);

  useEffect(() => {
    if (!profile) return;
    setBloodGroup(profile.bloodGroup);
    setWeightKg(profile.weightKg !== null ? String(profile.weightKg) : '');
    setDateOfBirth(profile.dateOfBirth ?? '');
    setAddressLine(profile.addressLine ?? '');
    setCoords(profile.location);
    setIsAvailable(profile.isAvailable);
    setShowOnMap(profile.showOnMap);
    setAllowEmergencySms(profile.allowEmergencySms);
  }, [profile]);

  function handleUseGps() {
    if (!navigator.geolocation) {
      toast.error('Geolocation unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.success('Coordinates updated');
      },
      () => toast.error('Location permission denied'),
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await saveProfile({
        bloodGroup,
        weightKg: weightKg ? Number(weightKg) : null,
        dateOfBirth: dateOfBirth || null,
        addressLine: addressLine.trim() || null,
        divisionId: profile?.divisionId ?? 1,
        districtId: profile?.districtId ?? 1,
        lat: coords.lat,
        lng: coords.lng,
        isAvailable,
        showOnMap,
        allowEmergencySms,
      }).unwrap();
      toast.success('Donor profile saved');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to save donor profile'));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Donor Profile"
        actions={
          !user?.phoneVerifiedAt ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/verify-otp">
                <ShieldCheck className="h-4 w-4" />
                Verify Phone
              </Link>
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-32 w-full" />
        </Card>
      ) : (
        <>
          {profile ? (
            <Alert variant={profile.eligibility.eligible ? 'default' : 'warning'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="font-medium">
                    Eligibility Status:{' '}
                    <Badge variant={profile.eligibility.eligible ? 'success' : 'warning'}>
                      {profile.eligibility.status}
                    </Badge>
                  </p>
                  {profile.eligibility.reasons.length > 0 ? (
                    <p className="text-xs opacity-90">{profile.eligibility.reasons.join(' · ')}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Total verified donations: {profile.totalDonations}
                      {profile.lastDonatedAt ? ` · Last donated ${formatDate(profile.lastDonatedAt)}` : ''}
                    </p>
                  )}
                </div>
                {profile.eligibility.nextEligibleAt ? (
                  <span className="text-xs font-medium tabular-nums">
                    Eligible on {formatDate(profile.eligibility.nextEligibleAt)}
                  </span>
                ) : null}
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Medical & Location Settings</CardTitle>
              <CardDescription>
                Exact coordinates, address, date of birth, and weight are kept strictly private.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-blood">Blood Group</Label>
                    <Select value={bloodGroup} onValueChange={(v) => setBloodGroup(v as BloodGroup)}>
                      <SelectTrigger id="prof-blood">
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
                    <Label htmlFor="prof-weight">Weight (kg)</Label>
                    <Input
                      id="prof-weight"
                      type="number"
                      min={20}
                      max={300}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="prof-dob">Date of Birth</Label>
                    <Input
                      id="prof-dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-address">Area / Address (private)</Label>
                  <Input
                    id="prof-address"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="Dhanmondi, Dhaka"
                  />
                </div>

                <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    Coordinates: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={handleUseGps}>
                    <LocateFixed className="h-3.5 w-3.5" />
                    Update from GPS
                  </Button>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="prof-available"
                      checked={isAvailable}
                      onCheckedChange={(c) => setIsAvailable(c === true)}
                    />
                    <Label htmlFor="prof-available" className="font-normal cursor-pointer">
                      Available to receive blood donation requests
                    </Label>
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="prof-map"
                      checked={showOnMap}
                      onCheckedChange={(c) => setShowOnMap(c === true)}
                    />
                    <Label htmlFor="prof-map" className="font-normal cursor-pointer">
                      Show approximate (~1 km) zone on the donor discovery map
                    </Label>
                  </div>

                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="prof-sms"
                      checked={allowEmergencySms}
                      onCheckedChange={(c) => setAllowEmergencySms(c === true)}
                    />
                    <Label htmlFor="prof-sms" className="font-normal cursor-pointer">
                      Receive urgent nearby SOS SMS notifications
                    </Label>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Profile'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
