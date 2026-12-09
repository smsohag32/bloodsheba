import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { AuthController } from '../../src/modules/auth/auth.controller.js';
import type {
  AuthRepository,
  AuthUserRecord,
  CreateRefreshTokenInput,
  RefreshTokenRecord,
} from '../../src/modules/auth/auth.repository.js';
import { createAuthRouter } from '../../src/modules/auth/auth.routes.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import type { OtpDispatchPayload, OtpProvider } from '../../src/modules/auth/otp.provider.js';
import { OtpService, type OtpRecord, type OtpStore } from '../../src/modules/auth/otp.service.js';
import { TokenService } from '../../src/modules/auth/token.service.js';

class InMemoryAuthRepository implements AuthRepository {
  users: AuthUserRecord[] = [];
  tokens: RefreshTokenRecord[] = [];
  private userSeq = 1;
  private tokenSeq = 1;

  async findUserById(id: number): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async findUserByPhone(phone: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.phone === phone) ?? null;
  }

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async createUser(input: {
    fullName: string;
    phone: string;
    email: string | null;
    passwordHash: string;
    preferredLanguage: 'en' | 'bn';
  }): Promise<AuthUserRecord> {
    const user: AuthUserRecord = {
      id: this.userSeq++,
      uuid: randomUUID(),
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      passwordHash: input.passwordHash,
      role: 'user',
      status: 'active',
      preferredLanguage: input.preferredLanguage,
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      idVerifiedAt: null,
      lastLoginAt: null,
    };
    this.users.push(user);
    return user;
  }

  async updateLastLogin(userId: number, at: Date): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) user.lastLoginAt = at;
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) user.passwordHash = passwordHash;
  }

  async markPhoneVerified(userId: number, at: Date): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) user.phoneVerifiedAt = at;
  }

  async markEmailVerified(userId: number, at: Date): Promise<void> {
    const user = this.users.find((u) => u.id === userId);
    if (user) user.emailVerifiedAt = at;
  }

  async createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const token: RefreshTokenRecord = {
      id: this.tokenSeq++,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      replacedById: null,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.tokens.push(token);
    return token;
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.tokens.find((t) => t.tokenHash === tokenHash) ?? null;
  }

  async rotateRefreshToken(
    oldTokenId: number,
    next: CreateRefreshTokenInput,
    revokedAt: Date,
  ): Promise<RefreshTokenRecord> {
    const created = await this.createRefreshToken(next);
    const old = this.tokens.find((t) => t.id === oldTokenId);
    if (old) {
      old.revokedAt = revokedAt;
      old.replacedById = created.id;
    }
    return created;
  }

  async revokeRefreshToken(tokenId: number, revokedAt: Date): Promise<void> {
    const token = this.tokens.find((t) => t.id === tokenId);
    if (token && !token.revokedAt) token.revokedAt = revokedAt;
  }

  async revokeTokenFamily(familyId: string, revokedAt: Date): Promise<void> {
    for (const token of this.tokens) {
      if (token.familyId === familyId && !token.revokedAt) {
        token.revokedAt = revokedAt;
      }
    }
  }

  async revokeAllUserTokens(userId: number, revokedAt: Date): Promise<void> {
    for (const token of this.tokens) {
      if (token.userId === userId && !token.revokedAt) {
        token.revokedAt = revokedAt;
      }
    }
  }
}

class InMemoryOtpStore implements OtpStore {
  rows: OtpRecord[] = [];
  private seq = 1;

  async findLatest(target: string, purpose: OtpRecord['purpose']): Promise<OtpRecord | null> {
    const matches = this.rows.filter((r) => r.target === target && r.purpose === purpose);
    return matches.length > 0 ? matches[matches.length - 1]! : null;
  }

  async create(
    input: Omit<OtpRecord, 'id' | 'attempts' | 'consumedAt' | 'createdAt'>,
  ): Promise<OtpRecord> {
    const row: OtpRecord = {
      ...input,
      id: this.seq++,
      attempts: 0,
      consumedAt: null,
      createdAt: new Date(),
    };
    this.rows.push(row);
    return row;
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

function setupTestServer() {
  const repo = new InMemoryAuthRepository();
  const otpStore = new InMemoryOtpStore();
  const dispatchedOtps: OtpDispatchPayload[] = [];
  const otpProvider: OtpProvider = {
    name: 'test-capture',
    async send(payload) {
      dispatchedOtps.push(payload);
    },
  };

  const tokenService = new TokenService({
    accessSecret: 'auth-routes-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  const otpService = new OtpService(otpStore, otpProvider, {
    secret: 'otp-hmac-test-secret-32-chars-minimum',
    ttlSeconds: 300,
    maxAttempts: 5,
    resendCooldownSeconds: 60,
  });

  const authService = new AuthService(repo, tokenService, otpService, 8);
  const authMiddleware = createAuthMiddleware(tokenService);
  const authController = new AuthController(authService, {
    name: 'bs_refresh_token',
    secure: false,
  });

  const authRouter = createAuthRouter({
    controller: authController,
    authenticate: authMiddleware.authenticate,
  });

  const app = createApp({ authRouter });
  return { app, repo, dispatchedOtps };
}

function extractRefreshCookie(setCookieHeader: string[] | string | undefined): string {
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = headers.find((h) => h.startsWith('bs_refresh_token='));
  expect(match).toBeTruthy();
  return match!.split(';')[0]!;
}

describe('/api/v1/auth endpoints', () => {
  it('registers a user, normalizes phone, sets HttpOnly cookie, and blocks duplicates', async () => {
    const { app } = setupTestServer();

    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rahim Uddin',
      phone: '01712345678',
      email: 'rahim@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.phone).toBe('+8801712345678');
    expect(res.body.data.user.permissions).toContain('donor:search');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(res.body.data.accessToken).toBeTruthy();

    const setCookie = res.headers['set-cookie'] as unknown as string[];
    expect(setCookie.some((c) => c.includes('bs_refresh_token=') && c.includes('HttpOnly'))).toBe(true);

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate User',
      phone: '+8801712345678',
      password: 'Password123',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('PHONE_EXISTS');
  });

  it('logs in, fetches /me, rotates refresh tokens, and revokes family on reuse', async () => {
    const { app } = setupTestServer();

    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Karim Hasan',
      phone: '01812345678',
      email: 'karim@example.com',
      password: 'Password123',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'karim@example.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);

    const accessToken = loginRes.body.data.accessToken as string;
    const firstCookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('karim@example.com');

    // First refresh rotates token cleanly.
    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [firstCookie]);
    expect(refreshRes.status).toBe(200);
    const secondCookie = extractRefreshCookie(refreshRes.headers['set-cookie']);
    expect(secondCookie).not.toBe(firstCookie);

    // Reusing the old refresh token triggers family revocation.
    const reuseRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [firstCookie]);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Even the rotated second cookie is now revoked because its family was compromised.
    const afterReuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', [secondCookie]);
    expect(afterReuse.status).toBe(401);
  });

  it('blocks suspended accounts from logging in', async () => {
    const { app, repo } = setupTestServer();

    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Suspended User',
      phone: '01912345678',
      password: 'Password123',
    });
    repo.users[0]!.status = 'suspended';

    const res = await request(app).post('/api/v1/auth/login').send({
      identifier: '01912345678',
      password: 'Password123',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('supports OTP phone verification and password reset flow', async () => {
    const { app, repo, dispatchedOtps } = setupTestServer();

    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Nadia Islam',
      phone: '01612345678',
      password: 'OldPassword1',
    });

    // Request and verify phone verification OTP.
    const reqVerify = await request(app).post('/api/v1/auth/otp/request').send({
      target: '01612345678',
      channel: 'sms',
      purpose: 'phone_verification',
    });
    expect(reqVerify.status).toBe(200);

    const verifyRes = await request(app).post('/api/v1/auth/otp/verify').send({
      target: '01612345678',
      purpose: 'phone_verification',
      code: dispatchedOtps[0]!.code,
    });
    expect(verifyRes.status).toBe(200);
    expect(repo.users[0]!.phoneVerifiedAt).toBeInstanceOf(Date);

    // Request password reset OTP and reset password.
    const reqReset = await request(app).post('/api/v1/auth/otp/request').send({
      target: '01612345678',
      channel: 'sms',
      purpose: 'password_reset',
    });
    expect(reqReset.status).toBe(200);

    const resetRes = await request(app).post('/api/v1/auth/password/reset').send({
      target: '01612345678',
      code: dispatchedOtps[1]!.code,
      newPassword: 'NewPassword2',
    });
    expect(resetRes.status).toBe(200);

    // Old password fails, new password succeeds.
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '01612345678',
      password: 'OldPassword1',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '01612345678',
      password: 'NewPassword2',
    });
    expect(newLogin.status).toBe(200);
  });

  it('supports logout and change-password session invalidation', async () => {
    const { app } = setupTestServer();

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Farhana Akter',
      phone: '01512345678',
      password: 'Password123',
    });
    const accessToken = reg.body.data.accessToken as string;
    const cookie = extractRefreshCookie(reg.headers['set-cookie']);

    const changeRes = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'UpdatedPass456',
      });
    expect(changeRes.status).toBe(200);

    // Existing refresh token should now be revoked.
    const refreshAfterChange = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [cookie]);
    expect(refreshAfterChange.status).toBe(401);
  });
});
