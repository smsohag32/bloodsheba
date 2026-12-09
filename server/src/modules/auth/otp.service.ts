import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { BadRequestError, TooManyRequestsError } from '../../common/errors.js';
import type { OtpChannel, OtpPurpose } from '../../shared/domain.js';
import { OtpCode } from './otp-code.model.js';
import type { OtpProvider } from './otp.provider.js';

export interface OtpRecord {
  id: number;
  userId: number | null;
  target: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface OtpStore {
  findLatest(target: string, purpose: OtpPurpose): Promise<OtpRecord | null>;
  create(input: Omit<OtpRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>): Promise<OtpRecord>;
  incrementAttempts(id: number): Promise<void>;
  markConsumed(id: number, consumedAt: Date): Promise<void>;
}

export class SequelizeOtpStore implements OtpStore {
  async findLatest(target: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
    const row = await OtpCode.findOne({
      where: { target, purpose },
      order: [['createdAt', 'DESC']],
    });
    return row ? (row.get({ plain: true }) as OtpRecord) : null;
  }

  async create(
    input: Omit<OtpRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>,
  ): Promise<OtpRecord> {
    const row = await OtpCode.create({
      userId: input.userId,
      target: input.target,
      channel: input.channel,
      purpose: input.purpose,
      codeHash: input.codeHash,
      maxAttempts: input.maxAttempts,
      expiresAt: input.expiresAt,
      consumedAt: null,
    });
    return row.get({ plain: true }) as OtpRecord;
  }

  async incrementAttempts(id: number): Promise<void> {
    await OtpCode.increment('attempts', { by: 1, where: { id } });
  }

  async markConsumed(id: number, consumedAt: Date): Promise<void> {
    await OtpCode.update({ consumedAt }, { where: { id } });
  }
}

export interface OtpServiceConfig {
  secret: string;
  ttlSeconds: number;
  maxAttempts: number;
  resendCooldownSeconds: number;
}

export class OtpService {
  constructor(
    private readonly store: OtpStore,
    private readonly provider: OtpProvider,
    private readonly cfg: OtpServiceConfig,
  ) {}

  async issue(input: {
    userId: number | null;
    target: string;
    channel: OtpChannel;
    purpose: OtpPurpose;
  }): Promise<{ expiresAt: Date; provider: string }> {
    const latest = await this.store.findLatest(input.target, input.purpose);
    if (latest && !latest.consumedAt) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      const cooldownMs = this.cfg.resendCooldownSeconds * 1000;
      if (elapsedMs < cooldownMs) {
        const waitSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
        throw new TooManyRequestsError(
          `Please wait ${waitSeconds}s before requesting another code`,
          'OTP_COOLDOWN',
        );
      }
    }

    const code = String(randomInt(100000, 1000000));
    const codeHash = this.hashCode(input.target, input.purpose, code);
    const expiresAt = new Date(Date.now() + this.cfg.ttlSeconds * 1000);

    await this.store.create({
      userId: input.userId,
      target: input.target,
      channel: input.channel,
      purpose: input.purpose,
      codeHash,
      maxAttempts: this.cfg.maxAttempts,
      expiresAt,
    });

    await this.provider.send({
      target: input.target,
      channel: input.channel,
      purpose: input.purpose,
      code,
      expiresInSeconds: this.cfg.ttlSeconds,
    });

    return { expiresAt, provider: this.provider.name };
  }

  async verify(input: {
    target: string;
    purpose: OtpPurpose;
    code: string;
  }): Promise<{ userId: number | null }> {
    const record = await this.store.findLatest(input.target, input.purpose);
    if (!record || record.consumedAt) {
      throw new BadRequestError('Verification code is invalid or expired', undefined, 'OTP_INVALID');
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestError('Verification code has expired', undefined, 'OTP_EXPIRED');
    }

    if (record.attempts >= record.maxAttempts) {
      throw new TooManyRequestsError(
        'Too many invalid attempts. Request a new verification code.',
        'OTP_LOCKED',
      );
    }

    const expected = this.hashCode(input.target, input.purpose, input.code.trim());
    const match = this.safeCompare(record.codeHash, expected);

    if (!match) {
      await this.store.incrementAttempts(record.id);
      throw new BadRequestError('Verification code is invalid', undefined, 'OTP_INVALID');
    }

    await this.store.markConsumed(record.id, new Date());
    return { userId: record.userId };
  }

  private hashCode(target: string, purpose: OtpPurpose, code: string): string {
    return createHmac('sha256', this.cfg.secret)
      .update(`${target}:${purpose}:${code}`)
      .digest('hex');
  }

  private safeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }
}
