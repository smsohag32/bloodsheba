import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, fk, nullableDate, pk } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'otp_codes',
    {
      id: pk('bigint'),
      user_id: fk('users', { allowNull: true, onDelete: 'CASCADE' }),
      target: { type: DataTypes.STRING(191), allowNull: false },
      channel: { type: enumOf('sms', 'email'), allowNull: false },
      purpose: {
        type: enumOf('phone_verification', 'password_reset', 'login'),
        allowNull: false,
      },
      code_hash: { type: DataTypes.STRING(64), allowNull: false },
      attempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      max_attempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 5 },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      consumed_at: nullableDate(),
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    TABLE_OPTIONS,
  );

  await qi.addIndex('otp_codes', ['target', 'purpose', 'created_at'], {
    name: 'otp_codes_target_purpose_recent',
  });
  await qi.addIndex('otp_codes', ['expires_at'], { name: 'otp_codes_expires' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('otp_codes');
};
