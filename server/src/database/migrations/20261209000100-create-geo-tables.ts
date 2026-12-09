import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, fk, pk, timestamps } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'geo_divisions',
    {
      id: pk('smallint'),
      name_en: { type: DataTypes.STRING(60), allowNull: false, unique: true },
      name_bn: { type: DataTypes.STRING(60), allowNull: false },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );

  await qi.createTable(
    'geo_districts',
    {
      id: pk('smallint'),
      division_id: fk('geo_divisions', { onDelete: 'RESTRICT', type: 'smallint' }),
      name_en: { type: DataTypes.STRING(60), allowNull: false },
      name_bn: { type: DataTypes.STRING(60), allowNull: false },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('geo_districts', ['division_id', 'name_en'], {
    name: 'geo_districts_division_name_unique',
    unique: true,
  });

  await qi.createTable(
    'geo_upazilas',
    {
      id: pk('smallint'),
      district_id: fk('geo_districts', { onDelete: 'RESTRICT', type: 'smallint' }),
      name_en: { type: DataTypes.STRING(80), allowNull: false },
      name_bn: { type: DataTypes.STRING(80), allowNull: false },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('geo_upazilas', ['district_id', 'name_en'], {
    name: 'geo_upazilas_district_name_unique',
    unique: true,
  });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('geo_upazilas');
  await qi.dropTable('geo_districts');
  await qi.dropTable('geo_divisions');
};
