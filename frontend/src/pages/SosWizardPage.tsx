import { useMemo, useState, type FormEvent } from 'react';
import { LocateFixed, Siren } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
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
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  DEFAULT_BD_CENTER,
  URGENCY_LEVELS,
  type BloodComponent,
  type BloodGroup,
  type UrgencyLevel,
} from '@/lib/constants';
import { getApiErrorMessage } from '@/lib/utils';
import { useCreateRequestMutation } from '@/store/api';

/**
 * Fast 3-step mobile-first SOS workflow designed to be completed in under 45 seconds.
 * Uses a stable client idempotencyKey so double-taps never trigger duplicate broadcasts.
 */
export function SosWizardPage() {
  const navigate = useNavigate();
  const [createRequest, { isLoading }] = useCreateRequestMutation();

  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('whole_blood');
  const [unitsRequired, setUnitsRequired] = useState('1');
  const [urgency, setUrgency] = useState<UrgencyLevel>('critical');
  const [allowCompatible, setAllowCompatible] = useState(true);

  const [patientName, setPatientName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalAddress, setHospitalAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [requiredBy, setRequiredBy] = useState(() => {
    const dt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_BD_CENTER.lat,
    lng: DEFAULT_BD_CENTER.lng,
  });

  function useCurrentGps() {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.success('Hospital coordinates updated from GPS');
      },
      () => toast.error('Could not read GPS location'),
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await createRequest({
        patientName: patientName.trim(),
        bloodGroup,
        component,
        unitsRequired: Math.max(1, Number.parseInt(unitsRequired, 10) || 1),
        allowCompatible,
        hospitalName: hospitalName.trim(),
        hospitalAddress: hospitalAddress.trim() || undefined,
        divisionId: 1,
        districtId: 1,
        lat: coords.lat,
        lng: coords.lng,
        urgency,
        requiredBy: new Date(requiredBy).toISOString(),
        contactPhone: contactPhone.trim(),
        idempotencyKey,
      }).unwrap();

      toast.success('Emergency SOS broadcast created');
      navigate('/requests');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not submit SOS request'));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Emergency Blood Request (SOS)" />

      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Badge variant={step >= 1 ? 'default' : 'secondary'}>1. Blood & Urgency</Badge>
        <span>→</span>
        <Badge variant={step >= 2 ? 'default' : 'secondary'}>2. Hospital & Contact</Badge>
        <span>→</span>
        <Badge variant={step === 3 ? 'default' : 'secondary'}>3. Confirm SOS</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {step === 1
              ? 'Blood Requirement'
              : step === 2
                ? 'Patient & Hospital Details'
                : 'Review & Broadcast'}
          </CardTitle>
          <CardDescription>
            {step === 1
              ? 'Select the required blood group, component, and urgency.'
              : step === 2
                ? 'Provide hospital and contact details for accepted donors.'
                : 'Confirm the information before alerting nearby eligible donors.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {step === 1 ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-blood">Blood Group</Label>
                    <Select value={bloodGroup} onValueChange={(v) => setBloodGroup(v as BloodGroup)}>
                      <SelectTrigger id="sos-blood">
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
                    <Label htmlFor="sos-component">Component</Label>
                    <Select
                      value={component}
                      onValueChange={(v) => setComponent(v as BloodComponent)}
                    >
                      <SelectTrigger id="sos-component">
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-units">Units Needed</Label>
                    <Input
                      id="sos-units"
                      type="number"
                      min={1}
                      max={20}
                      value={unitsRequired}
                      onChange={(e) => setUnitsRequired(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sos-urgency">Urgency</Label>
                    <Select value={urgency} onValueChange={(v) => setUrgency(v as UrgencyLevel)}>
                      <SelectTrigger id="sos-urgency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {URGENCY_LEVELS.map((u) => (
                          <SelectItem key={u.value} value={u.value}>
                            {u.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Checkbox
                    id="sos-compatible"
                    checked={allowCompatible}
                    onCheckedChange={(c) => setAllowCompatible(c === true)}
                  />
                  <Label htmlFor="sos-compatible" className="text-sm font-normal cursor-pointer">
                    Also alert compatible donor blood groups if exact matches are limited
                  </Label>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="button" onClick={() => setStep(2)}>
                    Continue
                  </Button>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-patient">Patient Name</Label>
                    <Input
                      id="sos-patient"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="Patient full name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-phone">Attendant Contact Phone</Label>
                    <Input
                      id="sos-phone"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="01712345678"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sos-hospital">Hospital Name</Label>
                  <Input
                    id="sos-hospital"
                    required
                    value={hospitalName}
                    onChange={(e) => setHospitalName(e.target.value)}
                    placeholder="e.g. Dhaka Medical College Hospital"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-address">Ward / Address (optional)</Label>
                    <Input
                      id="sos-address"
                      value={hospitalAddress}
                      onChange={(e) => setHospitalAddress(e.target.value)}
                      placeholder="Ward 12, Bed 4"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sos-deadline">Required By</Label>
                    <Input
                      id="sos-deadline"
                      type="datetime-local"
                      required
                      value={requiredBy}
                      onChange={(e) => setRequiredBy(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    Hospital GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={useCurrentGps}>
                    <LocateFixed className="h-3.5 w-3.5" />
                    Use GPS
                  </Button>
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button
                    type="button"
                    disabled={!patientName.trim() || !hospitalName.trim() || !contactPhone.trim()}
                    onClick={() => setStep(3)}
                  >
                    Review SOS
                  </Button>
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div className="space-y-2 rounded-md border border-border bg-muted/30 p-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge>{bloodGroup}</Badge>
                    <Badge variant={urgency === 'critical' ? 'destructive' : 'warning'}>{urgency}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {unitsRequired} unit(s) · {component.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="font-medium text-foreground">{hospitalName}</p>
                  <p className="text-xs text-muted-foreground">
                    Patient: {patientName} · Contact: {contactPhone} (masked publicly)
                  </p>
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)}>
                    Back
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    <Siren className="h-4 w-4" />
                    {isLoading ? 'Broadcasting...' : 'Broadcast Emergency SOS'}
                  </Button>
                </div>
              </>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
