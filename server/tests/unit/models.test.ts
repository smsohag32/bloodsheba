import { Sequelize } from 'sequelize';
import { describe, expect, it } from 'vitest';
import { initModels } from '../../src/database/models.js';

// Creating a Sequelize instance does not open a connection, so this runs offline.
const sequelize = new Sequelize('offline', 'offline', '', { dialect: 'mysql', logging: false });
const models = initModels(sequelize);

describe('model registry', () => {
  it('registers every table from the Phase 1 schema', () => {
    const tables = Object.values(models).map((m) => m.getTableName()).sort();
    expect(tables).toEqual(
      [
        'audit_logs',
        'blood_banks',
        'blood_camps',
        'blood_inventory',
        'blood_requests',
        'camp_registrations',
        'chat_messages',
        'donation_logs',
        'donor_profiles',
        'geo_districts',
        'geo_divisions',
        'geo_upazilas',
        'notification_logs',
        'organization_members',
        'organizations',
        'otp_codes',
        'refresh_tokens',
        'reports',
        'request_responses',
        'users',
      ].sort(),
    );
  });

  it('is idempotent', () => {
    expect(() => initModels(sequelize)).not.toThrow();
  });

  it('maps camelCase attributes to snake_case columns', () => {
    expect(models.DonorProfile.getAttributes().bloodGroup?.field).toBe('blood_group');
    expect(models.DonorProfile.getAttributes().userId?.field).toBe('user_id');
    expect(models.BloodRequest.getAttributes().escalationTier?.field).toBe('escalation_tier');
  });

  it('wires the key associations with explicit foreign keys', () => {
    const { User, BloodRequest, RequestResponse, ChatMessage, Organization } = models;
    expect(User.associations.donorProfile?.foreignKey).toBe('userId');
    expect(BloodRequest.associations.responses?.foreignKey).toBe('requestId');
    expect(RequestResponse.associations.donor?.foreignKey).toBe('donorId');
    expect(ChatMessage.associations.response?.foreignKey).toBe('responseId');
    expect(Organization.associations.facilities?.foreignKey).toBe('organizationId');
  });

  it('keeps soft deletion on core entities and off on append-only logs', () => {
    expect(models.User.options.paranoid).toBe(true);
    expect(models.BloodRequest.options.paranoid).toBe(true);
    expect(models.DonationLog.options.paranoid).toBe(true);
    expect(models.AuditLog.options.paranoid).toBeFalsy();
    expect(models.ChatMessage.options.paranoid).toBeFalsy();
  });

  it('never exposes the password hash', () => {
    const user = models.User.build({
      fullName: 'Test User',
      phone: '+8801700000000',
      email: null,
      passwordHash: 'secret-hash',
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      idVerifiedAt: null,
      lastLoginAt: null,
      suspendedAt: null,
      suspensionReason: null,
      deletedAt: null,
    });
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(user)).not.toContain('secret-hash');
  });

  it('validates phone numbers as E.164', async () => {
    const base = {
      fullName: 'Test User',
      email: null,
      passwordHash: 'x',
      phoneVerifiedAt: null,
      emailVerifiedAt: null,
      idVerifiedAt: null,
      lastLoginAt: null,
      suspendedAt: null,
      suspensionReason: null,
      deletedAt: null,
    };
    await expect(models.User.build({ ...base, phone: '01712345678' }).validate()).rejects.toThrow();
    await expect(models.User.build({ ...base, phone: '+8801712345678' }).validate()).resolves.toBeDefined();
  });
});
