import { logger } from '../../common/logger.js';
import type { OtpChannel, OtpPurpose } from '../../shared/domain.js';

export interface OtpDispatchPayload {
  target: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  code: string;
  expiresInSeconds: number;
}

export interface OtpProvider {
  readonly name: string;
  send(payload: OtpDispatchPayload): Promise<void>;
}

/**
 * Development adapter that logs OTP codes locally. Production deployments
 * should wire an SMS/Email provider (SSL Wireless, BulkSMSBD, Twilio, SMTP).
 */
export class ConsoleOtpProvider implements OtpProvider {
  readonly name = 'console';

  async send(payload: OtpDispatchPayload): Promise<void> {
    logger.info('OTP dispatched via console provider', {
      channel: payload.channel,
      purpose: payload.purpose,
      target: payload.target,
      code: payload.code,
      expiresInSeconds: payload.expiresInSeconds,
    });
  }
}
