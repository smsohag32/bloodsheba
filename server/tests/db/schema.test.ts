import { QueryTypes, type Model, type ModelStatic, type Sequelize } from 'sequelize';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../src/config/index.js';
import { createSequelize } from '../../src/database/connection.js';
import { toPoint } from '../../src/database/geo.js';
import { createMigrator, type Migrator } from '../../src/database/migrator.js';
import { initModels, type Models } from '../../src/database/models.js';
import { runSeeders } from '../../src/database/seeders/index.js';

/**
 * Integration tests against a real MySQL 8 database (DB_TEST_NAME).
 * They rebuild the schema from scratch, so never point them at real data:
 * config refuses to run tests when DB_TEST_NAME equals DB_NAME.
 */

let sequelize: Sequelize;
let migrator: Migrator;
let models: Models;

const EXPECTED_TABLES = [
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
  'reports',
  'request_responses',
  'schema_migrations',
  'users',
];

const select = <T extends object>(sql: string, replacements: unknown[] = []) =>
  sequelize.query<T>(sql, { type: QueryTypes.SELECT, replacements });

async function tableNames(): Promise<string[]> {
  const rows = await select<{ name: string }>(
    'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME',
    [config.database.name],
  );
  return rows.map((r) => r.name);
}

const userFields = (phone: string) => ({
  fullName: 'Integration Test User',
  phone,
  email: null,
  passwordHash: 'not-a-real-hash',
  phoneVerifiedAt: null,
  emailVerifiedAt: null,
  idVerifiedAt: null,
  lastLoginAt: null,
  suspendedAt: null,
  suspensionReason: null,
  deletedAt: null,
});

async function createDonor(phone: string, at: { lat: number; lng: number }) {
  const division = await models.Division.findOne({ where: { nameEn: 'Dhaka' } });
  const district = await models.District.findOne({ where: { nameEn: 'Dhaka' } });
  const user = await models.User.create(userFields(phone));
  const profile = await models.DonorProfile.create({
    userId: user.id,
    bloodGroup: 'O+',
    gender: null,
    dateOfBirth: null,
    weightKg: 62.5,
    divisionId: division!.id,
    districtId: district!.id,
    upazilaId: null,
    addressLine: null,
    location: toPoint(at),
    lastDonatedAt: null,
    nextEligibleAt: null,
    deferralReason: null,
    deferralUntil: null,
    regularDonorVerifiedAt: null,
    deletedAt: null,
  });
  return { user, profile };
}

beforeAll(async () => {
  expect(config.database.name).toBe(process.env.DB_TEST_NAME ?? 'bloodsheba_test');
  sequelize = createSequelize(config.database);
  migrator = createMigrator(sequelize, { silent: true });
  models = initModels(sequelize);
  await migrator.down({ to: 0 });
  await migrator.up();
  await runSeeders(sequelize, { isProduction: false });
});

afterAll(async () => {
  await sequelize?.close();
});

describe('schema', () => {
  it('creates every table', async () => {
    expect(await tableNames()).toEqual(EXPECTED_TABLES);
  });

  it('uses utf8mb4 everywhere (Bengali text)', async () => {
    const rows = await select<{ name: string; collation: string }>(
      'SELECT TABLE_NAME AS name, TABLE_COLLATION AS collation FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?',
      [config.database.name],
    );
    for (const row of rows) expect(row.collation, row.name).toMatch(/^utf8mb4_/);
  });

  it('keeps every model ENUM in sync with the database column', async () => {
    for (const model of Object.values(models) as ModelStatic<Model>[]) {
      for (const [name, attribute] of Object.entries(model.getAttributes())) {
        const values = (attribute as { values?: string[] }).values;
        if (!values) continue;
        const [column] = await select<{ type: string }>(
          'SELECT COLUMN_TYPE AS type FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
          [config.database.name, model.getTableName(), attribute.field ?? name],
        );
        const dbValues = [...(column?.type ?? '').matchAll(/'([^']*)'/g)].map((m) => m[1]);
        expect(dbValues, `${model.getTableName()}.${attribute.field}`).toEqual(values);
      }
    }
  });

  it('declares spatial columns as SRID 0 POINTs with a spatial index', async () => {
    const columns = await select<{ table: string; srid: number }>(
      `SELECT TABLE_NAME AS \`table\`, SRS_ID AS srid FROM information_schema.ST_GEOMETRY_COLUMNS
       WHERE TABLE_SCHEMA = ? AND COLUMN_NAME = 'location' ORDER BY TABLE_NAME`,
      [config.database.name],
    );
    expect(columns).toEqual([
      { table: 'blood_banks', srid: 0 },
      { table: 'blood_camps', srid: 0 },
      { table: 'blood_requests', srid: 0 },
      { table: 'donor_profiles', srid: 0 },
    ]);
    const indexes = await select<{ table: string }>(
      `SELECT DISTINCT TABLE_NAME AS \`table\` FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = ? AND INDEX_TYPE = 'SPATIAL' ORDER BY TABLE_NAME`,
      [config.database.name],
    );
    expect(indexes.map((i) => i.table)).toEqual(columns.map((c) => c.table));
  });

  it('defines foreign keys with the intended delete rules', async () => {
    const rules = await select<{ table: string; column: string; rule: string }>(
      `SELECT k.TABLE_NAME AS \`table\`, k.COLUMN_NAME AS \`column\`, r.DELETE_RULE AS rule
       FROM information_schema.KEY_COLUMN_USAGE k
       JOIN information_schema.REFERENTIAL_CONSTRAINTS r
         ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
       WHERE k.TABLE_SCHEMA = ?`,
      [config.database.name],
    );
    const rule = (table: string, column: string) =>
      rules.find((r) => r.table === table && r.column === column)?.rule;

    expect(rules.length).toBeGreaterThanOrEqual(45);
    expect(rule('donor_profiles', 'user_id')).toBe('CASCADE');
    expect(rule('donation_logs', 'donor_id')).toBe('RESTRICT');
    expect(rule('blood_requests', 'requester_id')).toBe('RESTRICT');
    expect(rule('request_responses', 'request_id')).toBe('CASCADE');
    expect(rule('chat_messages', 'response_id')).toBe('CASCADE');
    expect(rule('blood_inventory', 'blood_bank_id')).toBe('RESTRICT');
    expect(rule('reports', 'reporter_id')).toBe('SET NULL');
    expect(rule('audit_logs', 'actor_id')).toBeUndefined();
  });
});

describe('seeders', () => {
  it('seeds 8 divisions and 64 districts with Bengali names', async () => {
    expect(await models.Division.count()).toBe(8);
    expect(await models.District.count()).toBe(64);
    const dhaka = await models.District.findOne({ where: { nameEn: 'Dhaka' } });
    expect(dhaka?.nameBn).toBe('ঢাকা');
  });

  it('is idempotent', async () => {
    await runSeeders(sequelize, { isProduction: false });
    expect(await models.Division.count()).toBe(8);
    expect(await models.District.count()).toBe(64);
  });

  it('refuses demo data in production', async () => {
    await expect(runSeeders(sequelize, { demo: true, isProduction: true })).rejects.toThrow(/production/);
  });
});

describe('spatial data', () => {
  it('round-trips a location as [lng, lat]', async () => {
    const { profile } = await createDonor('+8801900000001', { lat: 23.8103, lng: 90.4125 });
    const reloaded = await models.DonorProfile.findByPk(profile.id);
    expect(reloaded?.location.coordinates).toEqual([90.4125, 23.8103]);
    expect(reloaded?.weightKg).toBe(62.5);
  });

  it('finds donors within a radius using the bounding box + exact distance', async () => {
    await createDonor('+8801900000002', { lat: 22.3569, lng: 91.7832 }); // Chattogram, ~200 km away
    const center = { lat: 23.8, lng: 90.41 }; // ~1.2 km from the first donor
    const km = 5;
    const latDelta = km / 111.32;
    const lngDelta = km / (111.32 * Math.cos((center.lat * Math.PI) / 180));
    const box =
      `POLYGON((${center.lng - lngDelta} ${center.lat - latDelta}, ${center.lng + lngDelta} ${center.lat - latDelta}, ` +
      `${center.lng + lngDelta} ${center.lat + latDelta}, ${center.lng - lngDelta} ${center.lat + latDelta}, ` +
      `${center.lng - lngDelta} ${center.lat - latDelta}))`;

    const rows = await select<{ id: number; distance: number }>(
      `SELECT id, ST_Distance_Sphere(location, ST_GeomFromText(?)) AS distance
       FROM donor_profiles
       WHERE MBRContains(ST_GeomFromText(?), location)
         AND ST_Distance_Sphere(location, ST_GeomFromText(?)) <= ?
       ORDER BY distance`,
      [`POINT(${center.lng} ${center.lat})`, box, `POINT(${center.lng} ${center.lat})`, km * 1000],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.distance).toBeGreaterThan(1000);
    expect(rows[0]!.distance).toBeLessThan(1500);
  });
});

describe('integrity rules', () => {
  it('cascades a user hard-delete to the donor profile', async () => {
    const { user, profile } = await createDonor('+8801900000003', { lat: 23.75, lng: 90.39 });
    await user.destroy({ force: true });
    expect(await models.DonorProfile.findByPk(profile.id, { paranoid: false })).toBeNull();
  });

  it('blocks deleting a user who has donation history', async () => {
    const { user } = await createDonor('+8801900000004', { lat: 23.75, lng: 90.39 });
    await models.DonationLog.create({
      donorId: user.id,
      requestId: null,
      campId: null,
      bloodBankId: null,
      bloodGroup: 'O+',
      component: 'whole_blood',
      volumeMl: null,
      donatedAt: new Date(),
      locationName: null,
      verifiedById: null,
      verifiedAt: null,
      nextEligibleAt: null,
      screening: { hemoglobinOk: true },
      certificateKey: null,
      deletedAt: null,
    });
    await expect(user.destroy({ force: true })).rejects.toThrow(/foreign key/i);
  });

  it('soft-deletes users by default', async () => {
    const { user } = await createDonor('+8801900000005', { lat: 23.75, lng: 90.39 });
    await user.destroy();
    expect(await models.User.findByPk(user.id)).toBeNull();
    expect(await models.User.findByPk(user.id, { paranoid: false })).not.toBeNull();
  });

  it('enforces CHECK constraints even when model validation is skipped', async () => {
    await expect(
      sequelize.query(
        `INSERT INTO blood_inventory (blood_bank_id, bag_number, blood_group, component, collected_at, expires_at)
         VALUES (1, 'X', 'A+', 'plasma', NOW(), NOW() - INTERVAL 1 DAY)`,
      ),
    ).rejects.toThrow(/check constraint|foreign key/i);
  });

  it('makes audit logs append-only at the database level', async () => {
    const entry = await models.AuditLog.create({
      actorId: null,
      actorRole: 'system',
      action: 'test.event',
      entityType: 'test',
      entityId: '1',
      changes: null,
      ipAddress: null,
      userAgent: null,
      correlationId: null,
    });
    await expect(sequelize.query('UPDATE audit_logs SET action = ? WHERE id = ?', { replacements: ['tampered', entry.id] })).rejects.toThrow(/append-only/);
    await expect(sequelize.query('DELETE FROM audit_logs WHERE id = ?', { replacements: [entry.id] })).rejects.toThrow(/append-only/);
  });
});

describe('migrations', () => {
  it('are fully reversible and re-applicable', async () => {
    await migrator.down({ to: 0 });
    expect(await tableNames()).toEqual(['schema_migrations']);
    await migrator.up();
    expect(await tableNames()).toEqual(EXPECTED_TABLES);
    expect(await migrator.pending()).toHaveLength(0);
  });
});
