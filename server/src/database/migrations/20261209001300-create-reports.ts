import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, fk, nullableDate, pk, timestamps } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'reports',
    {
      id: pk(),
      reporter_id: fk('users', { onDelete: 'SET NULL' }),
      reported_user_id: fk('users', { onDelete: 'SET NULL' }),
      target_type: { type: enumOf('user', 'blood_request', 'organization', 'chat_message'), allowNull: false },
      // BIGINT: chat_messages ids are BIGINT.
      target_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      reason: {
        type: enumOf(
          'fake_number',
          'broker_scam',
          'fake_request',
          'harassment',
          'impersonation',
          'inappropriate',
          'other',
        ),
        allowNull: false,
      },
      description: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: enumOf('open', 'under_review', 'resolved', 'dismissed'),
        allowNull: false,
        defaultValue: 'open',
      },
      assigned_to_id: fk('users', { onDelete: 'SET NULL' }),
      resolved_by_id: fk('users', { onDelete: 'SET NULL' }),
      resolution_note: { type: DataTypes.STRING(1000), allowNull: true },
      resolved_at: nullableDate(),
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  // Moderation queue.
  await qi.addIndex('reports', ['status', 'created_at'], { name: 'reports_queue' });
  // "How many reports does this target / this user have?" (fraud signals)
  await qi.addIndex('reports', ['target_type', 'target_id'], { name: 'reports_target' });
  await qi.addIndex('reports', ['reported_user_id', 'status'], { name: 'reports_reported_user' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('reports');
};
