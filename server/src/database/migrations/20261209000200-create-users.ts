import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, nullableDate, pk, softDelete, timestamps, uuidColumn } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'users',
    {
      id: pk(),
      uuid: uuidColumn(),
      full_name: { type: DataTypes.STRING(120), allowNull: false },
      phone: { type: DataTypes.STRING(20), allowNull: false, unique: true },
      email: { type: DataTypes.STRING(191), allowNull: true, unique: true },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      role: { type: enumOf('user', 'moderator', 'super_admin'), allowNull: false, defaultValue: 'user' },
      status: {
        type: enumOf('active', 'suspended', 'deactivated'),
        allowNull: false,
        defaultValue: 'active',
      },
      preferred_language: { type: enumOf('en', 'bn'), allowNull: false, defaultValue: 'en' },
      phone_verified_at: nullableDate(),
      email_verified_at: nullableDate(),
      id_verified_at: nullableDate(),
      last_login_at: nullableDate(),
      suspended_at: nullableDate(),
      suspension_reason: { type: DataTypes.STRING(500), allowNull: true },
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  // Admin user lists filter by role/status and sort by newest.
  await qi.addIndex('users', ['role', 'status', 'created_at'], { name: 'users_role_status_created' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('users');
};
