import bcrypt from 'bcryptjs';
import type { Transaction } from 'sequelize';
import { z } from 'zod';
import { PHONE_E164 } from '../../modules/users/user.model.js';
import type { Models } from '../models.js';

export const PASSWORD_HASH_ROUNDS = 12;

const adminSeedSchema = z.object({
  SEED_ADMIN_NAME: z.string().trim().min(2).default('Platform Admin'),
  SEED_ADMIN_PHONE: z.string().trim().regex(PHONE_E164, 'must be E.164, e.g. +8801712345678'),
  SEED_ADMIN_EMAIL: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.email().nullable())
    .default(null),
  SEED_ADMIN_PASSWORD: z.string().min(12, 'must be at least 12 characters'),
});

/**
 * Creates the first super admin from SEED_ADMIN_* variables, if they are set.
 * Never overwrites an existing account (in particular, never resets a password).
 */
export async function seedSuperAdmin(
  { User, AuditLog }: Models,
  transaction: Transaction,
  source: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  if (!source.SEED_ADMIN_PHONE || !source.SEED_ADMIN_PASSWORD) {
    return 'skipped (SEED_ADMIN_PHONE / SEED_ADMIN_PASSWORD not set)';
  }

  const parsed = adminSeedSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid admin seed configuration: ${issues}`);
  }
  const { SEED_ADMIN_NAME, SEED_ADMIN_PHONE, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = parsed.data;

  const existing = await User.findOne({ where: { phone: SEED_ADMIN_PHONE }, paranoid: false, transaction });
  if (existing) return `exists (${existing.role}), left unchanged`;

  const now = new Date();
  const admin = await User.create(
    {
      fullName: SEED_ADMIN_NAME,
      phone: SEED_ADMIN_PHONE,
      email: SEED_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, PASSWORD_HASH_ROUNDS),
      role: 'super_admin',
      phoneVerifiedAt: now,
      emailVerifiedAt: null,
      idVerifiedAt: null,
      lastLoginAt: null,
      suspendedAt: null,
      suspensionReason: null,
      deletedAt: null,
    },
    { transaction },
  );

  await AuditLog.create(
    {
      actorId: null,
      actorRole: 'system',
      action: 'user.seed_super_admin',
      entityType: 'user',
      entityId: String(admin.id),
      changes: { role: 'super_admin' },
      ipAddress: null,
      userAgent: null,
      correlationId: null,
    },
    { transaction },
  );

  return `created super admin #${admin.id}`;
}
