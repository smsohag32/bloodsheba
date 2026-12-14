import { Award, Droplet, Printer, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { getApiErrorMessage } from '@/lib/utils';
import { useGetMyDonorCardQuery } from '@/store/api';

/** Printable Digital Donor ID Card displaying QR verification and verified milestones. */
export function DonorCardPage() {
  const { data, isLoading, error } = useGetMyDonorCardQuery();
  const card = data?.data.donorCard;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Digital Donor ID Card"
        actions={
          card ? (
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Card
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Card className="p-6 space-y-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-40 w-full" />
        </Card>
      ) : error || !card ? (
        <Alert variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{getApiErrorMessage(error, 'Complete your donor profile to generate your ID card.')}</span>
            <Button asChild size="sm" variant="outline">
              <Link to="/donor/profile">Set up Donor Profile</Link>
            </Button>
          </div>
        </Alert>
      ) : (
        <Card className="overflow-hidden border-primary/25">
          <div className="flex items-center justify-between bg-primary px-6 py-4 text-primary-foreground">
            <div className="flex items-center gap-2">
              <Droplet className="h-5 w-5" />
              <div>
                <p className="text-sm font-semibold tracking-wide">BLOODSHEBA</p>
                <p className="text-[11px] opacity-85">Voluntary Donor Identity Card</p>
              </div>
            </div>
            <span className="rounded-md bg-white/15 px-3 py-1 text-lg font-bold tracking-tight">
              {card.bloodGroup}
            </span>
          </div>

          <CardContent className="grid gap-6 p-6 sm:grid-cols-3">
            <div className="space-y-4 sm:col-span-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Donor Name</p>
                <p className="text-xl font-semibold text-foreground">{card.fullName}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {card.badges.phoneVerified ? (
                  <Badge variant="success">
                    <ShieldCheck className="h-3 w-3" /> Phone Verified
                  </Badge>
                ) : null}
                {card.badges.idVerified ? (
                  <Badge variant="success">
                    <ShieldCheck className="h-3 w-3" /> ID Verified
                  </Badge>
                ) : null}
                {card.badges.regularDonor ? (
                  <Badge variant="secondary">Verified Regular Donor</Badge>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Verified Donations</p>
                  <p className="font-semibold tabular-nums">{card.totalDonations}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Eligibility</p>
                  <p className="font-semibold capitalize">{card.eligibilityStatus}</p>
                </div>
              </div>

              {card.milestones.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <Award className="h-3.5 w-3.5 text-primary" /> Milestones
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {card.milestones.map((m) => (
                      <Badge key={m} variant="outline">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col items-center justify-center rounded-md border border-border bg-white p-3 text-center">
              <img
                src={card.qrDataUrl}
                alt="Donor verification QR code"
                className="h-32 w-32 object-contain"
              />
              <p className="mt-2 text-[11px] text-zinc-600">Scan to verify donor</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
