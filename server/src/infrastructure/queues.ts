import { Queue, type ConnectionOptions } from 'bullmq';
import { logger } from '../common/logger.js';
import type { CooldownScheduler } from '../modules/donors/donation.service.js';
import {
  buildEscalationPlan,
  type EscalationPolicyConfig,
  type EscalationTier,
} from '../modules/requests/escalation.policy.js';
import type { EscalationScheduler } from '../modules/requests/request.service.js';

export const QUEUE_NAMES = {
  sosEscalation: 'sos-escalation',
  donorCooldown: 'donor-cooldown',
  deadLetter: 'dead-letter',
} as const;

export interface SosEscalationJobData {
  requestId: number;
  tier: EscalationTier;
}

export interface DonorCooldownJobData {
  donorUserId: number;
  eligibleAt: string;
}

export interface DeadLetterJobData {
  sourceQueue: string;
  jobName: string;
  jobId: string | undefined;
  payload: unknown;
  failedReason: string;
  failedAt: string;
}

export class QueueRegistry implements EscalationScheduler, CooldownScheduler {
  readonly sosEscalation: Queue<SosEscalationJobData>;
  readonly donorCooldown: Queue<DonorCooldownJobData>;
  readonly deadLetter: Queue<DeadLetterJobData>;

  constructor(
    connection: ConnectionOptions,
    private readonly escalationConfig: EscalationPolicyConfig,
  ) {
    const defaultJobOptions = {
      attempts: 3,
      backoff: { type: 'exponential' as const, delay: 5000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    };

    this.sosEscalation = new Queue<SosEscalationJobData>(QUEUE_NAMES.sosEscalation, {
      connection,
      defaultJobOptions,
    });

    this.donorCooldown = new Queue<DonorCooldownJobData>(QUEUE_NAMES.donorCooldown, {
      connection,
      defaultJobOptions,
    });

    this.deadLetter = new Queue<DeadLetterJobData>(QUEUE_NAMES.deadLetter, {
      connection,
      defaultJobOptions: { removeOnComplete: false, removeOnFail: false },
    });
  }

  async scheduleRequestEscalations(requestId: number): Promise<void> {
    const tiers = buildEscalationPlan(this.escalationConfig);
    for (const step of tiers) {
      const jobId = `sos-${requestId}-tier-${step.tier}`;
      await this.sosEscalation.add(
        `tier-${step.tier}`,
        { requestId, tier: step.tier },
        {
          jobId,
          delay: step.delayMinutes * 60 * 1000,
          priority: step.tier,
        },
      );
    }
    logger.info('Scheduled SOS escalation jobs', { requestId, tiers: tiers.length });
  }

  async scheduleReactivation(donorUserId: number, eligibleAt: Date): Promise<void> {
    const delay = Math.max(0, eligibleAt.getTime() - Date.now());
    const jobId = `cooldown-${donorUserId}-${eligibleAt.getTime()}`;
    await this.donorCooldown.add(
      'reactivate-donor',
      { donorUserId, eligibleAt: eligibleAt.toISOString() },
      { jobId, delay },
    );
  }

  async moveToDeadLetter(data: DeadLetterJobData): Promise<void> {
    await this.deadLetter.add('failed-job', data);
  }

  async close(): Promise<void> {
    await Promise.all([
      this.sosEscalation.close(),
      this.donorCooldown.close(),
      this.deadLetter.close(),
    ]);
  }
}
