import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import {
  BLOOD_COMPONENTS_V1,
  BLOOD_GROUPS_V1,
  TABLE_OPTIONS,
  enumOf,
  fk,
  pk,
  timestamps,
} from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'blood_inventory',
    {
      id: pk(),
      blood_bank_id: fk('blood_banks', { onDelete: 'RESTRICT' }),
      donation_log_id: fk('donation_logs', { onDelete: 'SET NULL' }),
      bag_number: { type: DataTypes.STRING(64), allowNull: false },
      blood_group: { type: enumOf(...BLOOD_GROUPS_V1), allowNull: false },
      component: { type: enumOf(...BLOOD_COMPONENTS_V1), allowNull: false },
      quantity: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 },
      volume_ml: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
      collected_at: { type: DataTypes.DATE, allowNull: false },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      status: {
        type: enumOf('available', 'reserved', 'issued', 'transferred', 'expired', 'discarded'),
        allowNull: false,
        defaultValue: 'available',
      },
      notes: { type: DataTypes.STRING(500), allowNull: true },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.sequelize.query(
    'ALTER TABLE `blood_inventory` ADD CONSTRAINT `blood_inventory_expiry_check` CHECK (`expires_at` > `collected_at`)',
  );
  await qi.addIndex('blood_inventory', ['blood_bank_id', 'bag_number'], {
    name: 'blood_inventory_bank_bag_unique',
    unique: true,
  });
  // FEFO: available stock of a group/component, soonest expiry first.
  await qi.addIndex('blood_inventory', ['blood_bank_id', 'blood_group', 'component', 'status', 'expires_at'], {
    name: 'blood_inventory_fefo',
  });
  // Expiry job across all banks.
  await qi.addIndex('blood_inventory', ['status', 'expires_at'], { name: 'blood_inventory_expiry' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('blood_inventory');
};
