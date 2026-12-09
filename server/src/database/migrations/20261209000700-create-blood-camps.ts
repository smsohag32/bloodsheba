import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import {
  TABLE_OPTIONS,
  addPointColumn,
  enumOf,
  fk,
  pk,
  softDelete,
  timestamps,
  uuidColumn,
} from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'blood_camps',
    {
      id: pk(),
      uuid: uuidColumn(),
      organization_id: fk('organizations', { onDelete: 'RESTRICT' }),
      title: { type: DataTypes.STRING(160), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      venue_name: { type: DataTypes.STRING(160), allowNull: false },
      address: { type: DataTypes.STRING(255), allowNull: true },
      division_id: fk('geo_divisions', { onDelete: 'RESTRICT', type: 'smallint' }),
      district_id: fk('geo_districts', { onDelete: 'RESTRICT', type: 'smallint' }),
      starts_at: { type: DataTypes.DATE, allowNull: false },
      ends_at: { type: DataTypes.DATE, allowNull: false },
      target_donors: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
      status: {
        type: enumOf('draft', 'published', 'ongoing', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      created_by_id: fk('users', { onDelete: 'SET NULL' }),
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  await addPointColumn(qi, 'blood_camps', 'location', 'district_id');
  await qi.sequelize.query(
    'ALTER TABLE `blood_camps` ADD CONSTRAINT `blood_camps_dates_check` CHECK (`ends_at` > `starts_at`)',
  );
  await qi.addIndex('blood_camps', ['status', 'starts_at'], { name: 'blood_camps_status_starts' });
  await qi.addIndex('blood_camps', ['organization_id', 'starts_at'], { name: 'blood_camps_org_starts' });
  await qi.addIndex('blood_camps', ['district_id', 'starts_at'], { name: 'blood_camps_district_starts' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('blood_camps');
};
