import { useState, type FormEvent } from 'react';
import { ArrowRight, Clock, HeartHandshake, MapPin, ShieldCheck, Siren } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, SEARCH_RADII_KM } from '@/lib/constants';
import { formatDateTime } from '@/lib/utils';
import { useListRequestsQuery } from '@/store/api';

/** Public landing page focused on immediate donor lookup and active emergency visibility. */
export function LandingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [component, setComponent] = useState<string>('whole_blood');
  const [radiusKm, setRadiusKm] = useState<string>('10');

  const { data: requestsRes, isLoading: loadingRequests } = useListRequestsQuery({
    page: 1,
    pageSize: 4,
  });

  function handleQuickSearch(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ bloodGroup, component, radiusKm });
    navigate(`/donors?${params.toString()}`);
  }

  const urgentRequests = requestsRes?.data.items ?? [];

  return (
    <div className="space-y-12 py-2">
      <section className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7 lg:pt-4">
          <Badge variant="outline" className="border-primary/30 text-primary">
            {t('hero.badge')}
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:leading-tight">
            {t('hero.title')}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            {t('hero.subtitle')}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg">
              <Link to="/sos">
                <Siren className="h-4 w-4" />
                {t('hero.ctaSos')}
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/donors">
                {t('hero.ctaSearch')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t('hero.quickSearchTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleQuickSearch} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="quick-blood-group">Blood Group</Label>
                <Select value={bloodGroup} onValueChange={setBloodGroup}>
                  <SelectTrigger id="quick-blood-group">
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="quick-component">Component</Label>
                  <Select value={component} onValueChange={setComponent}>
                    <SelectTrigger id="quick-component">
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

                <div className="space-y-1.5">
                  <Label htmlFor="quick-radius">Radius</Label>
                  <Select value={radiusKm} onValueChange={setRadiusKm}>
                    <SelectTrigger id="quick-radius">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEARCH_RADII_KM.map((km) => (
                        <SelectItem key={km} value={String(km)}>
                          Within {km} km
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" className="w-full">
                {t('hero.ctaSearch')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 border-y border-border py-8 md:grid-cols-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Privacy-First Donor Discovery
          </div>
          <p className="text-sm text-muted-foreground">
            Exact home coordinates are never exposed. Phone numbers stay masked until a donor explicitly accepts an emergency request.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="h-4 w-4 text-primary" />
            Automated Cooldown & Eligibility
          </div>
          <p className="text-sm text-muted-foreground">
            Component-specific cooldown windows protect donor health while keeping active availability accurate.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <HeartHandshake className="h-4 w-4 text-primary" />
            Real-Time Hospital Coordination
          </div>
          <p className="text-sm text-muted-foreground">
            Multi-tier SOS escalation connects nearby donors, university blood clubs, and hospitals in minutes.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Active Emergency Requests</h2>
          <Button asChild variant="link" size="sm" className="px-0">
            <Link to="/requests">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {loadingRequests ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-4 space-y-2">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </Card>
            ))}
          </div>
        ) : urgentRequests.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No active emergency blood requests right now.
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {urgentRequests.map((req) => (
              <Card key={req.uuid} className="flex flex-col justify-between p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge>{req.bloodGroup}</Badge>
                    <Badge variant={req.urgency === 'critical' ? 'destructive' : 'warning'}>
                      {req.urgency}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-foreground">{req.hospitalName}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {req.unitsFulfilled}/{req.unitsRequired} units · {formatDateTime(req.requiredBy)}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                  <Link to={`/requests?respond=${req.uuid}`}>Respond</Link>
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
