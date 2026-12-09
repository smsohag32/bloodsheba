import type { BloodComponent, EligibilityStatus } from '../../shared/domain.js';

export type CooldownPolicy = Record<BloodComponent, number>;

export const DEFAULT_COOLDOWN_DAYS: CooldownPolicy = {
  whole_blood: 90,
  packed_rbc: 90,
  platelets: 14,
  plasma: 28,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MIN_DONOR_WEIGHT_KG = 45;
const MIN_DONOR_AGE_YEARS = 18;
const MAX_DONOR_AGE_YEARS = 65;

export function computeNextEligibleDate(
  donatedAt: Date,
  component: BloodComponent,
  policy: CooldownPolicy = DEFAULT_COOLDOWN_DAYS,
): Date {
  const days = policy[component];
  return new Date(donatedAt.getTime() + days * MS_PER_DAY);
}

export interface EligibilityInput {
  eligibilityStatus: EligibilityStatus;
  nextEligibleAt: Date | null;
  deferralUntil: Date | null;
  deferralReason: string | null;
  weightKg: number | null;
  dateOfBirth: string | null;
}

export interface EligibilityEvaluation {
  eligible: boolean;
  status: EligibilityStatus;
  reasons: string[];
  nextEligibleAt: Date | null;
  daysRemaining: number;
}

function calculateAgeYears(dateOfBirth: string, now: Date): number | null {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function evaluateDonorEligibility(
  input: EligibilityInput,
  now = new Date(),
): EligibilityEvaluation {
  const reasons: string[] = [];

  if (input.eligibilityStatus === 'ineligible') {
    reasons.push('Profile is marked medically ineligible');
    return {
      eligible: false,
      status: 'ineligible',
      reasons,
      nextEligibleAt: null,
      daysRemaining: 0,
    };
  }

  if (input.weightKg !== null && input.weightKg < MIN_DONOR_WEIGHT_KG) {
    reasons.push(`Minimum donor weight is ${MIN_DONOR_WEIGHT_KG} kg`);
  }

  if (input.dateOfBirth) {
    const age = calculateAgeYears(input.dateOfBirth, now);
    if (age !== null && (age < MIN_DONOR_AGE_YEARS || age > MAX_DONOR_AGE_YEARS)) {
      reasons.push(`Donor age must be between ${MIN_DONOR_AGE_YEARS} and ${MAX_DONOR_AGE_YEARS}`);
    }
  }

  if (reasons.length > 0) {
    return {
      eligible: false,
      status: 'ineligible',
      reasons,
      nextEligibleAt: null,
      daysRemaining: 0,
    };
  }

  if (input.deferralUntil && input.deferralUntil.getTime() > now.getTime()) {
    const daysRemaining = Math.ceil((input.deferralUntil.getTime() - now.getTime()) / MS_PER_DAY);
    reasons.push(input.deferralReason ?? 'Temporary medical deferral active');
    return {
      eligible: false,
      status: 'deferred',
      reasons,
      nextEligibleAt: input.deferralUntil,
      daysRemaining,
    };
  }

  if (input.nextEligibleAt && input.nextEligibleAt.getTime() > now.getTime()) {
    const daysRemaining = Math.ceil((input.nextEligibleAt.getTime() - now.getTime()) / MS_PER_DAY);
    reasons.push(`In post-donation cooldown (${daysRemaining} day(s) remaining)`);
    return {
      eligible: false,
      status: 'cooldown',
      reasons,
      nextEligibleAt: input.nextEligibleAt,
      daysRemaining,
    };
  }

  return {
    eligible: true,
    status: 'eligible',
    reasons: [],
    nextEligibleAt: null,
    daysRemaining: 0,
  };
}
