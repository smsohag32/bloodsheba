import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors.js';
import type { DonationLogRecord, DonationRepository } from './donation.repository.js';
import type { LogDonationInput, VerifyDonationInput } from './donation.schema.js';
import type { DonorRepository } from './donor.repository.js';
import {
  computeNextEligibleDate,
  DEFAULT_COOLDOWN_DAYS,
  type CooldownPolicy,
} from './eligibility.js';

export interface CooldownScheduler {
  scheduleReactivation(donorUserId: number, eligibleAt: Date): Promise<void>;
}

const noopCooldownScheduler: CooldownScheduler = {
  async scheduleReactivation() {},
};

export class DonationService {
  constructor(
    private readonly donationRepo: DonationRepository,
    private readonly donorRepo: DonorRepository,
    private readonly cooldownPolicy: CooldownPolicy = DEFAULT_COOLDOWN_DAYS,
    private readonly cooldownScheduler: CooldownScheduler = noopCooldownScheduler,
  ) {}

  async logDonation(donorId: number, input: LogDonationInput): Promise<DonationLogRecord> {
    if (input.donatedAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new BadRequestError('Donation date cannot be in the future', undefined, 'INVALID_DATE');
    }

    return this.donationRepo.create({
      donorId,
      requestId: input.requestId ?? null,
      campId: input.campId ?? null,
      bloodBankId: input.bloodBankId ?? null,
      bloodGroup: input.bloodGroup,
      component: input.component,
      units: input.units,
      volumeMl: input.volumeMl ?? null,
      donatedAt: input.donatedAt,
      locationName: input.locationName ?? null,
      screening: input.screening ?? null,
    });
  }

  async listMyDonations(donorId: number): Promise<DonationLogRecord[]> {
    return this.donationRepo.listByDonorId(donorId);
  }

  async verifyDonation(
    donationId: number,
    verifierId: number,
    input: VerifyDonationInput,
  ): Promise<DonationLogRecord> {
    const existing = await this.donationRepo.findById(donationId);
    if (!existing) {
      throw new NotFoundError('Donation record not found', 'DONATION_NOT_FOUND');
    }
    if (existing.verificationStatus !== 'pending') {
      throw new ConflictError('Donation has already been reviewed', 'DONATION_ALREADY_REVIEWED');
    }

    const now = new Date();
    const nextEligibleAt =
      input.decision === 'verified'
        ? computeNextEligibleDate(existing.donatedAt, existing.component, this.cooldownPolicy)
        : null;

    const updated = await this.donationRepo.updateVerification(donationId, {
      verificationStatus: input.decision,
      verifiedById: verifierId,
      verifiedAt: now,
      nextEligibleAt,
    });

    if (input.decision === 'verified' && nextEligibleAt) {
      const profile = await this.donorRepo.findByUserId(existing.donorId);
      if (profile) {
        const stillCoolingDown = nextEligibleAt.getTime() > now.getTime();
        await this.donorRepo.updateFields(existing.donorId, {
          lastDonatedAt: existing.donatedAt,
          nextEligibleAt: stillCoolingDown ? nextEligibleAt : null,
          eligibilityStatus: stillCoolingDown ? 'cooldown' : 'eligible',
          totalDonations: profile.totalDonations + 1,
        });

        if (stillCoolingDown) {
          await this.cooldownScheduler.scheduleReactivation(existing.donorId, nextEligibleAt);
        }
      }
    }

    return updated;
  }
}
