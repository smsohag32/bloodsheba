import { Worker, type ConnectionOptions } from 'bullmq';
import { logger } from '../../common/logger.js';
import {
  QUEUE_NAMES,
  type QueueRegistry,
  type SosEscalationJobData,
} from '../../infrastructure/queues.js';
import { NotificationLog } from '../notifications/notification-log.model.js';
import type {
  EscalationNotification,
  EscalationNotificationSink,
  EscalationProcessor,
} from './escalation.policy.js';

/**
 * Records idempotent delivery logs in `notification_logs`. External SMS/push
 * adapters plug in here once provider credentials are configured.
 */
export class SequelizeNotificationSink implements EscalationNotificationSink {
  async dispatch(notification: EscalationNotification): Promise<boolean> {
    const [, created] = await NotificationLog.findOrCreate({
      where: { idempotencyKey: notification.idempotencyKey },
      defaults: {
        userId: notification.userId,
        channel: notification.channel,
        provider: 'local_log',
        recipientMasked: notification.recipientMasked,
        eventType: `sos_tier_${notification.tier}`,
        template: 'emergency_sos_alert',
        referenceType: 'blood_request',
        referenceId: notification.requestId,
        idempotencyKey: notification.idempotencyKey,
        status: 'sent',
        providerMessageId: null,
        lastError: null,
        cost: null,
        costCurrency: null,
        sentAt: new Date(),
        deliveredAt: null,
        failedAt: null,
        metadata: { tier: notification.tier },
      },
    });
    return created;
  }
}

export function createEscalationWorker(
  connection: ConnectionOptions,
  processor: EscalationProcessor,
  queues: QueueRegistry,
): Worker<SosEscalationJobData> {
  const worker = new Worker<SosEscalationJobData>(
    QUEUE_NAMES.sosEscalation,
    async (job) => {
      return processor.execute(job.data.requestId, job.data.tier);
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => {
    logger.error('SOS escalation job failed', {
      jobId: job?.id,
      requestId: job?.data.requestId,
      tier: job?.data.tier,
      attemptsMade: job?.attemptsMade,
      err: err.message,
    });

    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      void queues.moveToDeadLetter({
        sourceQueue: QUEUE_NAMES.sosEscalation,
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
