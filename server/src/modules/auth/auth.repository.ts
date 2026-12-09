import { Op, type Sequelize } from 'sequelize';
import type { Language, PlatformRole, UserStatus } from '../../shared/domain.js';
import { User } from '../users/user.model.js';
import { RefreshToken } from './refresh-token.model.js';

export interface AuthUserRecord {
  id: number;
  uuid: string;
  fullName: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  role: PlatformRole;
  status: UserStatus;
  preferredLanguage: Language;
  phoneVerifiedAt: Date | null;
  emailVerifiedAt: Date | null;
  idVerifiedAt: Date | null;
  lastLoginAt: Date | null;
}

export interface RefreshTokenRecord {
  id: number;
  userId: number;
  familyId: string;
  tokenHash: string;
  replacedById: number | null;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CreateRefreshTokenInput {
  userId: number;
  familyId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
}

export interface AuthRepository {
  findUserById(id: number): Promise<AuthUserRecord | null>;
  findUserByPhone(phone: string): Promise<AuthUserRecord | null>;
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  createUser(input: {
    fullName: string;
    phone: string;
    email: string | null;
    passwordHash: string;
    preferredLanguage: Language;
  }): Promise<AuthUserRecord>;
  updateLastLogin(userId: number, at: Date): Promise<void>;
  updatePassword(userId: number, passwordHash: string): Promise<void>;
  markPhoneVerified(userId: number, at: Date): Promise<void>;
  markEmailVerified(userId: number, at: Date): Promise<void>;

  createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  rotateRefreshToken(
    oldTokenId: number,
    next: CreateRefreshTokenInput,
    revokedAt: Date,
  ): Promise<RefreshTokenRecord>;
  revokeRefreshToken(tokenId: number, revokedAt: Date): Promise<void>;
  revokeTokenFamily(familyId: string, revokedAt: Date): Promise<void>;
  revokeAllUserTokens(userId: number, revokedAt: Date): Promise<void>;
}

function toUserRecord(user: User): AuthUserRecord {
  const plain = user.get({ plain: true });
  return {
    id: plain.id,
    uuid: plain.uuid,
    fullName: plain.fullName,
    phone: plain.phone,
    email: plain.email,
    passwordHash: plain.passwordHash,
    role: plain.role,
    status: plain.status,
    preferredLanguage: plain.preferredLanguage,
    phoneVerifiedAt: plain.phoneVerifiedAt,
    emailVerifiedAt: plain.emailVerifiedAt,
    idVerifiedAt: plain.idVerifiedAt,
    lastLoginAt: plain.lastLoginAt,
  };
}

function toTokenRecord(token: RefreshToken): RefreshTokenRecord {
  const plain = token.get({ plain: true });
  return {
    id: plain.id,
    userId: plain.userId,
    familyId: plain.familyId,
    tokenHash: plain.tokenHash,
    replacedById: plain.replacedById,
    userAgent: plain.userAgent,
    ipAddress: plain.ipAddress,
    expiresAt: plain.expiresAt,
    revokedAt: plain.revokedAt,
  };
}

export class SequelizeAuthRepository implements AuthRepository {
  constructor(private readonly sequelize: Sequelize) {}

  async findUserById(id: number): Promise<AuthUserRecord | null> {
    const user = await User.scope('withPassword').findByPk(id);
    return user ? toUserRecord(user) : null;
  }

  async findUserByPhone(phone: string): Promise<AuthUserRecord | null> {
    const user = await User.scope('withPassword').findOne({ where: { phone } });
    return user ? toUserRecord(user) : null;
  }

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const user = await User.scope('withPassword').findOne({ where: { email } });
    return user ? toUserRecord(user) : null;
  }

  async createUser(input: {
    fullName: string;
    phone: string;
    email: string | null;
    passwordHash: string;
    preferredLanguage: Language;
  }): Promise<AuthUserRecord> {
    const user = await User.create({
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      passwordHash: input.passwordHash,
      preferredLanguage: input.preferredLanguage,
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      idVerifiedAt: null,
      lastLoginAt: null,
      suspendedAt: null,
      suspensionReason: null,
      deletedAt: null,
    });
    return toUserRecord(user);
  }

  async updateLastLogin(userId: number, at: Date): Promise<void> {
    await User.update({ lastLoginAt: at }, { where: { id: userId } });
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await User.update({ passwordHash }, { where: { id: userId } });
  }

  async markPhoneVerified(userId: number, at: Date): Promise<void> {
    await User.update({ phoneVerifiedAt: at }, { where: { id: userId } });
  }

  async markEmailVerified(userId: number, at: Date): Promise<void> {
    await User.update({ emailVerifiedAt: at }, { where: { id: userId } });
  }

  async createRefreshToken(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const row = await RefreshToken.create({
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      replacedById: null,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });
    return toTokenRecord(row);
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const row = await RefreshToken.findOne({ where: { tokenHash } });
    return row ? toTokenRecord(row) : null;
  }

  async rotateRefreshToken(
    oldTokenId: number,
    next: CreateRefreshTokenInput,
    revokedAt: Date,
  ): Promise<RefreshTokenRecord> {
    return this.sequelize.transaction(async (transaction) => {
      const created = await RefreshToken.create(
        {
          userId: next.userId,
          familyId: next.familyId,
          tokenHash: next.tokenHash,
          replacedById: null,
          userAgent: next.userAgent,
          ipAddress: next.ipAddress,
          expiresAt: next.expiresAt,
          revokedAt: null,
        },
        { transaction },
      );

      await RefreshToken.update(
        { revokedAt, replacedById: created.id },
        { where: { id: oldTokenId }, transaction },
      );

      return toTokenRecord(created);
    });
  }

  async revokeRefreshToken(tokenId: number, revokedAt: Date): Promise<void> {
    await RefreshToken.update(
      { revokedAt },
      { where: { id: tokenId, revokedAt: { [Op.is]: null } } },
    );
  }

  async revokeTokenFamily(familyId: string, revokedAt: Date): Promise<void> {
    await RefreshToken.update(
      { revokedAt },
      { where: { familyId, revokedAt: { [Op.is]: null } } },
    );
  }

  async revokeAllUserTokens(userId: number, revokedAt: Date): Promise<void> {
    await RefreshToken.update(
      { revokedAt },
      { where: { userId, revokedAt: { [Op.is]: null } } },
    );
  }
}
