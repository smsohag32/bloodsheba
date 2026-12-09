import { describe, expect, it } from 'vitest';
import { anonymizeLocation, haversineDistanceKm } from '../../src/database/geo.js';
import {
  CLINICAL_COMPATIBILITY_DISCLAIMER,
  getCompatibleDonorGroups,
  isDonorCompatible,
} from '../../src/modules/donors/compatibility.js';
import {
  computeNextEligibleDate,
  evaluateDonorEligibility,
} from '../../src/modules/donors/eligibility.js';

describe('blood compatibility engine', () => {
  it('returns exact match only by default and includes disclaimer', () => {
    const res = getCompatibleDonorGroups('A+', 'whole_blood', false);
    expect(res.donorBloodGroups).toEqual(['A+']);
    expect(res.disclaimer).toBe(CLINICAL_COMPATIBILITY_DISCLAIMER);
  });

  it('applies component-specific rules for RBC vs Plasma', () => {
    const rbcForO = getCompatibleDonorGroups('O-', 'packed_rbc', true);
    expect(rbcForO.donorBloodGroups).toEqual(['O-']);

    const plasmaForO = getCompatibleDonorGroups('O-', 'plasma', true);
    expect(plasmaForO.donorBloodGroups).toContain('AB-');
    expect(plasmaForO.donorBloodGroups).toContain('AB+');

    expect(isDonorCompatible('O-', 'AB+', 'packed_rbc')).toBe(true);
    expect(isDonorCompatible('AB+', 'O-', 'packed_rbc')).toBe(false);
    expect(isDonorCompatible('AB+', 'O-', 'plasma')).toBe(true);
  });
});

describe('eligibility & cooldown engine', () => {
  it('computes component-specific cooldown dates', () => {
    const donatedAt = new Date('2026-01-01T00:00:00Z');
    const whole = computeNextEligibleDate(donatedAt, 'whole_blood');
    const platelets = computeNextEligibleDate(donatedAt, 'platelets');
    const plasma = computeNextEligibleDate(donatedAt, 'plasma');

    expect(Math.round((whole.getTime() - donatedAt.getTime()) / 86400000)).toBe(90);
    expect(Math.round((platelets.getTime() - donatedAt.getTime()) / 86400000)).toBe(14);
    expect(Math.round((plasma.getTime() - donatedAt.getTime()) / 86400000)).toBe(28);
  });

  it('evaluates cooldown, deferral, weight, and eligible states', () => {
    const now = new Date('2026-06-01T00:00:00Z');

    const cooldown = evaluateDonorEligibility(
      {
        eligibilityStatus: 'cooldown',
        nextEligibleAt: new Date('2026-06-11T00:00:00Z'),
        deferralUntil: null,
        deferralReason: null,
        weightKg: 65,
        dateOfBirth: '1998-05-01',
      },
      now,
    );
    expect(cooldown.eligible).toBe(false);
    expect(cooldown.status).toBe('cooldown');
    expect(cooldown.daysRemaining).toBe(10);

    const underweight = evaluateDonorEligibility(
      {
        eligibilityStatus: 'eligible',
        nextEligibleAt: null,
        deferralUntil: null,
        deferralReason: null,
        weightKg: 42,
        dateOfBirth: '1998-05-01',
      },
      now,
    );
    expect(underweight.eligible).toBe(false);
    expect(underweight.status).toBe('ineligible');

    const ready = evaluateDonorEligibility(
      {
        eligibilityStatus: 'cooldown',
        nextEligibleAt: new Date('2026-05-01T00:00:00Z'),
        deferralUntil: null,
        deferralReason: null,
        weightKg: 68,
        dateOfBirth: '1998-05-01',
      },
      now,
    );
    expect(ready.eligible).toBe(true);
    expect(ready.status).toBe('eligible');
  });
});

describe('geo distance & anonymization', () => {
  it('computes Haversine distance and coarsens donor coordinates', () => {
    // Dhaka Medical College to Shahbag (~1.3km)
    const km = haversineDistanceKm(
      { lat: 23.7259, lng: 90.3976 },
      { lat: 23.7389, lng: 90.3958 },
    );
    expect(km).toBeGreaterThan(1);
    expect(km).toBeLessThan(2);

    expect(anonymizeLocation({ lat: 23.725987, lng: 90.397641 })).toEqual({
      lat: 23.73,
      lng: 90.4,
    });
  });
});
