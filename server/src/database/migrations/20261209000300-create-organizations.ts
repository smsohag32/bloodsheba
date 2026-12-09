import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, fk, nullableDate, pk, softDelete, timestamps } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'organizations',
    {
      id: pk(),
      slug: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      name: { type: DataTypes.STRING(160), allowNull: false },
      type: {
        type: enumOf('university_club', 'ngo', 'volunteer_group', 'hospital', 'blood_bank'),
        allowNull: false,
      },
      description: { type: DataTypes.TEXT, allowNull: true },
      email: { type: DataTypes.STRING(191), allowNull: true },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      website: { type: DataTypes.STRING(255), allowNull: true },
      logo_key: { type: DataTypes.STRING(255), allowNull: true },
      division_id: fk('geo_divisions', { onDelete: 'SET NULL', type: 'smallint' }),
      district_id: fk('geo_districts', { onDelete: 'SET NULL', type: 'smallint' }),
      address: { type: DataTypes.STRING(255), allowNull: true },
      status: { type: enumOf('pending', 'active', 'suspended'), allowNull: false, defaultValue: 'pending' },
      verified_at: nullableDate(),
      created_by_id: fk('users', { onDelete: 'SET NULL' }),
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('organizations', ['type', 'status'], { name: 'organizations_type_status' });
  await qi.addIndex('organizations', ['district_id', 'type'], { name: 'organizations_district_type' });

  await qi.createTable(
    'organization_members',
    {
      id: pk(),
      organization_id: fk('organizations', { onDelete: 'CASCADE' }),
      user_id: fk('users', { onDelete: 'CASCADE' }),
      role: {
        type: enumOf('owner', 'admin', 'manager', 'coordinator', 'member'),
        allowNull: false,
        defaultValue: 'member',
      },
      status: { type: enumOf('invited', 'active', 'removed'), allowNull: false, defaultValue: 'active' },
      member_code: { type: DataTypes.STRING(50), allowNull: true },
      joined_at: nullableDate(),
      endorsed_at: nullableDate(),
      endorsed_by_id: fk('users', { onDelete: 'SET NULL' }),
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('organization_members', ['organization_id', 'user_id'], {
    name: 'organization_members_org_user_unique',
    unique: true,
  });
  // "Which organizations does this user belong to?" (permission checks)
  await qi.addIndex('organization_members', ['user_id', 'status'], { name: 'organization_members_user_status' });
  // Roster listing per organization, filtered by role.
  await qi.addIndex('organization_members', ['organization_id', 'status', 'role'], {
    name: 'organization_members_org_status_role',
  });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('organization_members');
  await qi.dropTable('organizations');
};
