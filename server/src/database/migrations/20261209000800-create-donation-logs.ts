import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import {
  BLOOD_COMPONENTS_V1,
  BLOOD_GROUPS_V1,
  TABLE_OPTIONS,
  enumOf,
  fk,
  nullableDate,
  pk,
  softDelete,
  timestamps,
  uuidColumn,
} from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'donation_logs',
    {
      id: pk(),
      uuid: uuidColumn(),
      // RESTRICT: donation history must never vanish with a user row.
      donor_id: fk('users', { onDelete: 'RESTRICT' }),
      request_id: fk('blood_requests', { onDelete: 'SET NULL' }),
      camp_id: fk('blood_camps', { onDelete: 'SET NULL' }),
      blood_bank_id: fk('blood_banks', { onDelete: 'SET NULL' }),
      blood_group: { type: enumOf(...BLOOD_GROUPS_V1), allowNull: false },
      component: { type: enumOf(...BLOOD_COMPONENTS_V1), allowNull: false },
      units: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1 },
      volume_ml: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
      donated_at: { type: DataTypes.DATE, allowNull: false },
      location_name: { type: DataTypes.STRING(200), allowNull: true },
      verification_status: {
        type: enumOf('pending', 'verified', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
      verified_by_id: fk('users', { onDelete: 'SET NULL' }),
      verified_at: nullableDate(),
      next_eligible_at: nullableDate(),
      screening: { type: DataTypes.JSON, allowNull: true },
      certificate_key: { type: DataTypes.STRING(255), allowNull: true },
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  // Donor timeline and "last donation" lookups.
  await qi.addIndex('donation_logs', ['donor_id', 'donated_at'], { name: 'donation_logs_donor_timeline' });
  // Verification queue.
  await qi.addIndex('donation_logs', ['verification_status', 'created_at'], {
    name: 'donation_logs_verification_queue',
  });
  await qi.addIndex('donation_logs', ['blood_bank_id', 'donated_at'], { name: 'donation_logs_bank_date' });
  await qi.addIndex('donation_logs', ['camp_id'], { name: 'donation_logs_camp' });
  await qi.addIndex('donation_logs', ['request_id'], { name: 'donation_logs_request' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('donation_logs');
};
