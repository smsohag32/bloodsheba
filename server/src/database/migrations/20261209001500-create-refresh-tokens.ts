import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, fk, nullableDate, pk } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'refresh_tokens',
    {
      id: pk('bigint'),
      user_id: fk('users', { allowNull: false, onDelete: 'CASCADE' }),
      family_id: { type: DataTypes.UUID, allowNull: false },
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      replaced_by_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'refresh_tokens', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      user_agent: { type: DataTypes.STRING(255), allowNull: true },
      ip_address: { type: DataTypes.STRING(45), allowNull: true },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      revoked_at: nullableDate(),
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    },
    TABLE_OPTIONS,
  );

  await qi.addIndex('refresh_tokens', ['user_id', 'revoked_at'], { name: 'refresh_tokens_user_active' });
  await qi.addIndex('refresh_tokens', ['family_id'], { name: 'refresh_tokens_family' });
  await qi.addIndex('refresh_tokens', ['expires_at'], { name: 'refresh_tokens_expires' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('refresh_tokens');
};
