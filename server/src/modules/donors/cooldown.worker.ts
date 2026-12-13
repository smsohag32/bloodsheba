import { Worker, type ConnectionOptions } from 'bullmq';
import { logger } from '../../common/logger.js';
import {
  QUEUE_NAMES,
  type DonorCooldownJobData,
  type QueueRegistry,
} from '../../infrastructure/queues.js';
import type { DonorRepository } from './donor.repository.js';

export function createCooldownWorker(
  connection: ConnectionOptions,
  donorRepo: DonorRepository,
  queues: QueueRegistry,
): Worker<DonorCooldownJobData> {
  const worker = new Worker<DonorCooldownJobData>(
    QUEUE_NAMES.donorCooldown,
    async (job) => {
      const profile = await donorRepo.findByUserId(job.data.donorUserId);
      if (!profile || profile.eligibilityStatus !== 'cooldown') {
        return { reactivated: false };
      }

      if (profile.nextEligibleAt && profile.nextEligibleAt.getTime() > Date.now()) {
        return { reactivated: false };
      }

      await donorRepo.updateFields(job.data.donorUserId, {
        eligibilityStatus: 'eligible',
        nextEligibleAt: null,
      });

      logger.info('Donor cooldown completed; marked eligible', {
        donorUserId: job.data.donorUserId,
      });
      return { reactivated: true };
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => {
    logger.error('Donor cooldown job failed', {
      jobId: job?.id,
      donorUserId: job?.data.donorUserId,
      err: err.message,
    });

    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      void queues.moveToDeadLetter({
        sourceQueue: QUEUE_NAMES.donorCooldown,
        jobName: job.name,
        jobId: job.id,
        payload: job.data,
        failedReason: err.message,
        failedAt: new Date().toISOString(),
      });
    }
  });

  return worker;
}
