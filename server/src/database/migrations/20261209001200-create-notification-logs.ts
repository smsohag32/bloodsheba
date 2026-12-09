import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, fk, nullableDate, pk, timestamps } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'notification_logs',
    {
      id: pk('bigint'),
      user_id: fk('users', { onDelete: 'SET NULL' }),
      channel: { type: enumOf('sms', 'push', 'web_push', 'whatsapp', 'email', 'in_app'), allowNull: false },
      provider: { type: DataTypes.STRING(40), allowNull: false },
      recipient_masked: { type: DataTypes.STRING(191), allowNull: true },
      event_type: { type: DataTypes.STRING(60), allowNull: false },
      template: { type: DataTypes.STRING(80), allowNull: true },
      reference_type: { type: DataTypes.STRING(40), allowNull: true },
      reference_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      // Guarantees at-most-once sending per (event, recipient, channel), even on job retries.
      idempotency_key: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      status: {
        type: enumOf('queued', 'sent', 'delivered', 'failed', 'dead'),
        allowNull: false,
        defaultValue: 'queued',
      },
      provider_message_id: { type: DataTypes.STRING(120), allowNull: true },
      attempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      last_error: { type: DataTypes.STRING(500), allowNull: true },
      cost: { type: DataTypes.DECIMAL(10, 4), allowNull: true },
      cost_currency: { type: DataTypes.CHAR(3), allowNull: true },
      sent_at: nullableDate(),
      delivered_at: nullableDate(),
      failed_at: nullableDate(),
      metadata: { type: DataTypes.JSON, allowNull: true },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('notification_logs', ['user_id', 'created_at'], { name: 'notification_logs_user' });
  // Delivery and cost analytics per channel.
  await qi.addIndex('notification_logs', ['channel', 'status', 'created_at'], {
    name: 'notification_logs_channel_status',
  });
  await qi.addIndex('notification_logs', ['reference_type', 'reference_id'], {
    name: 'notification_logs_reference',
  });
  // Provider delivery-report webhooks look rows up by provider message id.
  await qi.addIndex('notification_logs', ['provider', 'provider_message_id'], {
    name: 'notification_logs_provider_message',
  });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('notification_logs');
};
