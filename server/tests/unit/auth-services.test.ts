import { describe, expect, it } from 'vitest';
import { BadRequestError, TooManyRequestsError, UnauthorizedError } from '../../src/common/errors.js';
import type { OtpDispatchPayload, OtpProvider } from '../../src/modules/auth/otp.provider.js';
import { OtpService, type OtpRecord, type OtpStore } from '../../src/modules/auth/otp.service.js';
import { hashPassword, verifyPassword } from '../../src/modules/auth/password.js';
import { TokenService } from '../../src/modules/auth/token.service.js';

class MemoryOtpStore implements OtpStore {
  rows: OtpRecord[] = [];
  private seq = 1;

  async findLatest(target: string, purpose: OtpRecord['purpose']): Promise<OtpRecord | null> {
    const matches = this.rows.filter((r) => r.target === target && r.purpose === purpose);
    return matches.length > 0 ? matches[matches.length - 1]! : null;
  }

  async create(
    input: Omit<OtpRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>,
  ): Promise<OtpRecord> {
    const record: OtpRecord = {
      ...input,
      id: this.seq++,
      attempts: 0,
      consumedAt: null,
      createdAt: new Date(),
    };
    this.rows.push(record);
    return record;
  }

  async incrementAttempts(id: number): Promise<void> {
    const row = this.rows.find((r) => r.id === id);
    if (row) row.attempts += 1;
  }

  async markConsumed(id: number, consumedAt: Date): Promise<void> {
    const row = this.rows.find((r) => r.id === id);
    if (row) row.consumedAt = consumedAt;
  }
}

class CaptureOtpProvider implements OtpProvider {
  readonly name = 'capture';
  sent: OtpDispatchPayload[] = [];
  async send(payload: OtpDispatchPayload): Promise<void> {
    this.sent.push(payload);
  }
}

describe('password helpers', () => {
  it('hashes and verifies passwords', async () => {
    const hash = await hashPassword('StrongPass!2026', 8);
    expect(hash).not.toBe('StrongPass!2026');
    expect(await verifyPassword('StrongPass!2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });
});

describe('TokenService', () => {
  const tokens = new TokenService({
    accessSecret: 'test-access-secret-with-at-least-32-characters',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  it('signs and verifies access tokens', () => {
    const jwt = tokens.signAccessToken({ sub: 'user-uuid-1', uid: 42, role: 'moderator' });
    const claims = tokens.verifyAccessToken(jwt);
    expect(claims).toEqual({ sub: 'user-uuid-1', uid: 42, role: 'moderator' });
  });

  it('rejects tampered tokens', () => {
    const jwt = tokens.signAccessToken({ sub: 'user-uuid-1', uid: 42, role: 'user' });
    expect(() => tokens.verifyAccessToken(`${jwt}x`)).toThrow(UnauthorizedError);
  });

  it('generates opaque refresh tokens with deterministic SHA-256 hash', () => {
    const first = tokens.generateRefreshToken();
    const second = tokens.generateRefreshToken(first.familyId);

    expect(first.rawToken).not.toBe(second.rawToken);
    expect(first.familyId).toBe(second.familyId);
    expect(tokens.hashToken(first.rawToken)).toBe(first.tokenHash);
    expect(tokens.hashesMatch(first.tokenHash, tokens.hashToken(first.rawToken))).toBe(true);
  });
});

describe('OtpService', () => {
  it('issues, verifies, and consumes a 6-digit OTP', async () => {
    const store = new MemoryOtpStore();
    const provider = new CaptureOtpProvider();
    const otp = new OtpService(store, provider, {
      secret: 'otp-secret-key-for-tests',
      ttlSeconds: 300,
      maxAttempts: 3,
      resendCooldownSeconds: 60,
    });

    await otp.issue({
      userId: 7,
      target: '+8801712345678',
      channel: 'sms',
      purpose: 'phone_verification',
    });

    const dispatched = provider.sent[0];
    expect(dispatched?.code).toMatch(/^\d{6}$/);

    const verified = await otp.verify({
      target: '+8801712345678',
      purpose: 'phone_verification',
      code: dispatched!.code,
    });
    expect(verified).toEqual({ userId: 7 });

    // Reusing a consumed code fails.
    await expect(
      otp.verify({
        target: '+8801712345678',
        purpose: 'phone_verification',
        code: dispatched!.code,
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('enforces resend cooldown and locks after max failed attempts', async () => {
    const store = new MemoryOtpStore();
    const provider = new CaptureOtpProvider();
    const otp = new OtpService(store, provider, {
      secret: 'otp-secret-key-for-tests',
      ttlSeconds: 300,
      maxAttempts: 2,
      resendCooldownSeconds: 60,
    });

    await otp.issue({
      userId: null,
      target: '+8801712345678',
      channel: 'sms',
      purpose: 'password_reset',
    });

    await expect(
      otp.issue({
        userId: null,
        target: '+8801712345678',
        channel: 'sms',
        purpose: 'password_reset',
      }),
    ).rejects.toThrow(TooManyRequestsError);

    await expect(
      otp.verify({ target: '+8801712345678', purpose: 'password_reset', code: '000000' }),
    ).rejects.toThrow(BadRequestError);
    await expect(
      otp.verify({ target: '+8801712345678', purpose: 'password_reset', code: '000000' }),
    ).rejects.toThrow(BadRequestError);
    await expect(
      otp.verify({ target: '+8801712345678', purpose: 'password_reset', code: provider.sent[0]!.code }),
    ).rejects.toThrow(TooManyRequestsError);
  });
});
