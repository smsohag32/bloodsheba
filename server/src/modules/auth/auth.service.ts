import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../common/errors.js';
import { normalizePhone } from '../../common/phone.js';
import type { Language, PlatformRole, UserStatus } from '../../shared/domain.js';
import type { AuthRepository, AuthUserRecord } from './auth.repository.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  RequestOtpInput,
  ResetPasswordInput,
  VerifyOtpInput,
} from './auth.schema.js';
import type { OtpService } from './otp.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { getPlatformPermissions, type PlatformPermission } from './permissions.js';
import type { TokenService } from './token.service.js';

export interface PublicUser {
  id: number;
  uuid: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: PlatformRole;
  status: UserStatus;
  preferredLanguage: Language;
  phoneVerifiedAt: Date | null;
  emailVerifiedAt: Date | null;
  idVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  permissions: PlatformPermission[];
}

export interface SessionMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

export interface AuthSessionResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

function toPublicUser(user: AuthUserRecord): PublicUser {
  return {
    id: user.id,
    uuid: user.uuid,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    role: user.role,
    status: user.status,
    preferredLanguage: user.preferredLanguage,
    phoneVerifiedAt: user.phoneVerifiedAt,
    emailVerifiedAt: user.emailVerifiedAt,
    idVerifiedAt: user.idVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    permissions: getPlatformPermissions(user.role),
  };
}

function ensureAccountActive(user: AuthUserRecord): void {
  if (user.status === 'suspended') {
    throw new ForbiddenError('Your account has been suspended', 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'deactivated') {
    throw new ForbiddenError('Your account is deactivated', 'ACCOUNT_DEACTIVATED');
  }
}

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly bcryptRounds: number,
  ) {}

  async register(input: RegisterInput, meta: SessionMeta): Promise<AuthSessionResult> {
    const existingPhone = await this.repo.findUserByPhone(input.phone);
    if (existingPhone) {
      throw new ConflictError('An account with this phone number already exists', 'PHONE_EXISTS');
    }

    if (input.email) {
      const existingEmail = await this.repo.findUserByEmail(input.email);
      if (existingEmail) {
        throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
      }
    }

    const passwordHash = await hashPassword(input.password, this.bcryptRounds);
    const user = await this.repo.createUser({
      fullName: input.fullName,
      phone: input.phone,
      email: input.email ?? null,
      passwordHash,
      preferredLanguage: input.preferredLanguage,
    });

    return this.issueSession(user, meta);
  }

  async login(input: LoginInput, meta: SessionMeta): Promise<AuthSessionResult> {
    const user = await this.findByIdentifier(input.identifier);
    if (!user) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    ensureAccountActive(user);

    const now = new Date();
    await this.repo.updateLastLogin(user.id, now);
    return this.issueSession({ ...user, lastLoginAt: now }, meta);
  }

  async refresh(rawRefreshToken: string | undefined, meta: SessionMeta): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Missing refresh token', 'MISSING_REFRESH_TOKEN');
    }

    const tokenHash = this.tokens.hashToken(rawRefreshToken);
    const existing = await this.repo.findRefreshTokenByHash(tokenHash);
    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    const now = new Date();

    // Reuse of an already-revoked token signals potential theft; invalidate the entire family.
    if (existing.revokedAt) {
      await this.repo.revokeTokenFamily(existing.familyId, now);
      throw new UnauthorizedError('Refresh token reuse detected. Please log in again.', 'REFRESH_TOKEN_REUSED');
    }

    if (existing.expiresAt.getTime() <= now.getTime()) {
      await this.repo.revokeRefreshToken(existing.id, now);
      throw new UnauthorizedError('Refresh token has expired', 'REFRESH_TOKEN_EXPIRED');
    }

    const user = await this.repo.findUserById(existing.userId);
    if (!user) {
      await this.repo.revokeTokenFamily(existing.familyId, now);
      throw new UnauthorizedError('Account not found', 'INVALID_REFRESH_TOKEN');
    }

    ensureAccountActive(user);

    const next = this.tokens.generateRefreshToken(existing.familyId);
    await this.repo.rotateRefreshToken(
      existing.id,
      {
        userId: user.id,
        familyId: next.familyId,
        tokenHash: next.tokenHash,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        expiresAt: next.expiresAt,
      },
      now,
    );

    const accessToken = this.tokens.signAccessToken({
      sub: user.uuid,
      uid: user.id,
      role: user.role,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: next.rawToken,
      refreshExpiresAt: next.expiresAt,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = this.tokens.hashToken(rawRefreshToken);
    const existing = await this.repo.findRefreshTokenByHash(tokenHash);
    if (existing && !existing.revokedAt) {
      await this.repo.revokeRefreshToken(existing.id, new Date());
    }
  }

  async logoutAll(userId: number): Promise<void> {
    await this.repo.revokeAllUserTokens(userId, new Date());
  }

  async getCurrentUser(userId: number): Promise<PublicUser> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    ensureAccountActive(user);
    return toPublicUser(user);
  }

  async changePassword(userId: number, input: ChangePasswordInput): Promise<void> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    const matches = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Current password is incorrect', 'INVALID_CREDENTIALS');
    }

    const nextHash = await hashPassword(input.newPassword, this.bcryptRounds);
    await this.repo.updatePassword(user.id, nextHash);
    await this.repo.revokeAllUserTokens(user.id, new Date());
  }

  async requestOtp(input: RequestOtpInput): Promise<{ expiresAt: Date | null }> {
    const normalizedTarget = this.normalizeOtpTarget(input.target, input.channel);
    const user =
      input.channel === 'email'
        ? await this.repo.findUserByEmail(normalizedTarget)
        : await this.repo.findUserByPhone(normalizedTarget);

    // Avoid disclosing whether an account exists during password reset.
    if (input.purpose === 'password_reset' && !user) {
      return { expiresAt: null };
    }

    const issued = await this.otp.issue({
      userId: user?.id ?? null,
      target: normalizedTarget,
      channel: input.channel,
      purpose: input.purpose,
    });

    return { expiresAt: issued.expiresAt };
  }

  async verifyOtp(input: VerifyOtpInput): Promise<{ verified: true }> {
    const normalizedTarget = this.normalizeAnyTarget(input.target);
    const result = await this.otp.verify({
      target: normalizedTarget,
      purpose: input.purpose,
      code: input.code,
    });

    if (input.purpose === 'phone_verification' && result.userId) {
      if (normalizedTarget.includes('@')) {
        await this.repo.markEmailVerified(result.userId, new Date());
      } else {
        await this.repo.markPhoneVerified(result.userId, new Date());
      }
    }

    return { verified: true };
  }

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const normalizedTarget = this.normalizeAnyTarget(input.target);
    const verified = await this.otp.verify({
      target: normalizedTarget,
      purpose: 'password_reset',
      code: input.code,
    });

    const user = verified.userId
      ? await this.repo.findUserById(verified.userId)
      : await this.findByIdentifier(normalizedTarget);

    if (!user) {
      throw new BadRequestError('Unable to reset password for this account', undefined, 'RESET_FAILED');
    }

    const nextHash = await hashPassword(input.newPassword, this.bcryptRounds);
    await this.repo.updatePassword(user.id, nextHash);
    await this.repo.revokeAllUserTokens(user.id, new Date());
  }

  private async issueSession(user: AuthUserRecord, meta: SessionMeta): Promise<AuthSessionResult> {
    const refresh = this.tokens.generateRefreshToken();
    await this.repo.createRefreshToken({
      userId: user.id,
      familyId: refresh.familyId,
      tokenHash: refresh.tokenHash,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt: refresh.expiresAt,
    });

    const accessToken = this.tokens.signAccessToken({
      sub: user.uuid,
      uid: user.id,
      role: user.role,
    });

    return {
      user: toPublicUser(user),
      accessToken,
      refreshToken: refresh.rawToken,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  private async findByIdentifier(identifier: string): Promise<AuthUserRecord | null> {
    const trimmed = identifier.trim();
    if (trimmed.includes('@')) {
      return this.repo.findUserByEmail(trimmed.toLowerCase());
    }
    const phone = normalizePhone(trimmed);
    if (!phone) return null;
    return this.repo.findUserByPhone(phone);
  }

  private normalizeOtpTarget(target: string, channel: 'sms' | 'email'): string {
    if (channel === 'email') {
      const normalized = target.trim().toLowerCase();
      if (!normalized.includes('@')) {
        throw new BadRequestError('Valid email address is required for email OTP');
      }
      return normalized;
    }

    const phone = normalizePhone(target);
    if (!phone) {
      throw new BadRequestError('Valid phone number is required for SMS OTP');
    }
    return phone;
  }

  private normalizeAnyTarget(target: string): string {
    const trimmed = target.trim();
    if (trimmed.includes('@')) return trimmed.toLowerCase();
    return normalizePhone(trimmed) ?? trimmed;
  }
}
