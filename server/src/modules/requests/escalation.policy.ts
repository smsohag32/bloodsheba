import { logger } from '../../common/logger.js';
import { maskPhone } from '../../common/phone.js';
import { getCompatibleDonorGroups } from '../donors/compatibility.js';
import type { DonorRepository } from '../donors/donor.repository.js';
import type { RequestRepository } from './request.repository.js';

export type EscalationTier = 1 | 2 | 3;

export interface EscalationPolicyConfig {
  tier1RadiusKm: number;
  tier2DelayMinutes: number;
  tier2RadiusKm: number;
  tier3DelayMinutes: number;
}

export interface EscalationTierStep {
  tier: EscalationTier;
  delayMinutes: number;
  radiusKm: number | null;
  includeDistrictScope: boolean;
  notifyClubsAndNgos: boolean;
  notifyBloodBanks: boolean;
}

export const DEFAULT_ESCALATION_POLICY: EscalationPolicyConfig = {
  tier1RadiusKm: 5,
  tier2DelayMinutes: 15,
  tier2RadiusKm: 15,
  tier3DelayMinutes: 30,
};

export function buildEscalationPlan(
  cfg: EscalationPolicyConfig = DEFAULT_ESCALATION_POLICY,
): EscalationTierStep[] {
  return [
    {
      tier: 1,
      delayMinutes: 0,
      radiusKm: cfg.tier1RadiusKm,
      includeDistrictScope: false,
      notifyClubsAndNgos: false,
      notifyBloodBanks: false,
    },
    {
      tier: 2,
      delayMinutes: cfg.tier2DelayMinutes,
      radiusKm: cfg.tier2RadiusKm,
      includeDistrictScope: false,
      notifyClubsAndNgos: true,
      notifyBloodBanks: false,
    },
    {
      tier: 3,
      delayMinutes: cfg.tier3DelayMinutes,
      radiusKm: null,
      includeDistrictScope: true,
      notifyClubsAndNgos: true,
      notifyBloodBanks: true,
    },
  ];
}

export interface EscalationNotification {
  userId: number;
  recipientMasked: string;
  idempotencyKey: string;
  requestId: number;
  tier: EscalationTier;
  channel: 'push' | 'sms';
  message: string;
}

export interface EscalationNotificationSink {
  dispatch(notification: EscalationNotification): Promise<boolean>;
}

export interface EscalationRunResult {
  skipped: boolean;
  reason?: string;
  tier: EscalationTier;
  matchedDonors: number;
  dispatchedCount: number;
}

export class EscalationProcessor {
  constructor(
    private readonly requestRepo: RequestRepository,
    private readonly donorRepo: DonorRepository,
    private readonly notificationSink: EscalationNotificationSink,
    private readonly policyCfg: EscalationPolicyConfig = DEFAULT_ESCALATION_POLICY,
  ) {}

  async execute(requestId: number, tier: EscalationTier): Promise<EscalationRunResult> {
    const req = await this.requestRepo.findById(requestId);
    if (!req) {
      return { skipped: true, reason: 'request_not_found', tier, matchedDonors: 0, dispatchedCount: 0 };
    }

    if (req.status === 'fulfilled' || req.status === 'cancelled' || req.status === 'expired') {
      return { skipped: true, reason: `request_${req.status}`, tier, matchedDonors: 0, dispatchedCount: 0 };
    }

    if (req.escalationTier >= tier) {
      return { skipped: true, reason: 'tier_already_processed', tier, matchedDonors: 0, dispatchedCount: 0 };
    }

    const step = buildEscalationPlan(this.policyCfg).find((s) => s.tier === tier)!;
    const compatibility = getCompatibleDonorGroups(
      req.bloodGroup,
      req.component,
      req.allowCompatible,
    );

    const searchPage = await this.donorRepo.search({
      bloodGroups: compatibility.donorBloodGroups,
      districtId: step.includeDistrictScope ? req.districtId : undefined,
      center: step.radiusKm !== null ? req.location : undefined,
      radiusKm: step.radiusKm ?? undefined,
      availableOnly: true,
      eligibleOnly: true,
      page: 1,
      pageSize: 100,
    });

    const alreadyResponded = new Set(req.responses.map((r) => r.donorId));
    let dispatchedCount = 0;

    for (const { profile } of searchPage.items) {
      if (profile.userId === req.requesterId || alreadyResponded.has(profile.userId)) {
        continue;
      }

      const idempotencyKey = `request:${req.id}:tier:${tier}:user:${profile.userId}:push`;
      const sent = await this.notificationSink.dispatch({
        userId: profile.userId,
        recipientMasked: maskPhone(profile.phone),
        idempotencyKey,
        requestId: req.id,
        tier,
        channel: 'push',
        message: `Urgent ${req.bloodGroup} (${req.component}) needed at ${req.hospitalName}`,
      });
      if (sent) dispatchedCount += 1;
    }

    await this.requestRepo.updateRequest(req.id, {
      escalationTier: tier,
      lastEscalatedAt: new Date(),
    });

    logger.info('Processed SOS escalation tier', {
      requestId: req.id,
      tier,
      matchedDonors: searchPage.items.length,
      dispatchedCount,
    });

    return {
      skipped: false,
      tier,
      matchedDonors: searchPage.items.length,
      dispatchedCount,
    };
  }
}
