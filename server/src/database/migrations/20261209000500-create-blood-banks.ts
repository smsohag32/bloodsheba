import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, addPointColumn, enumOf, fk, pk, softDelete, timestamps } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'blood_banks',
    {
      id: pk(),
      organization_id: fk('organizations', { onDelete: 'RESTRICT' }),
      name: { type: DataTypes.STRING(160), allowNull: false },
      license_number: { type: DataTypes.STRING(80), allowNull: true },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      email: { type: DataTypes.STRING(191), allowNull: true },
      address: { type: DataTypes.STRING(255), allowNull: false },
      division_id: fk('geo_divisions', { onDelete: 'RESTRICT', type: 'smallint' }),
      district_id: fk('geo_districts', { onDelete: 'RESTRICT', type: 'smallint' }),
      upazila_id: fk('geo_upazilas', { onDelete: 'SET NULL', type: 'smallint' }),
      is_open24h: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      accepts_emergency: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      status: { type: enumOf('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  await addPointColumn(qi, 'blood_banks', 'location', 'upazila_id');
  await qi.addIndex('blood_banks', ['district_id', 'status'], { name: 'blood_banks_district_status' });
  await qi.addIndex('blood_banks', ['organization_id'], { name: 'blood_banks_organization' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('blood_banks');
};
