import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, createdAt, enumOf, fk, nullableDate, pk } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'chat_messages',
    {
      id: pk('bigint'),
      // The room: the private thread between a requester and one donor.
      response_id: fk('request_responses', { onDelete: 'CASCADE' }),
      sender_id: fk('users', { onDelete: 'SET NULL' }), // NULL for system messages
      type: { type: enumOf('text', 'quick_action', 'system'), allowNull: false, defaultValue: 'text' },
      body: { type: DataTypes.TEXT, allowNull: false },
      quick_action: { type: DataTypes.STRING(40), allowNull: true },
      delivered_at: nullableDate(),
      read_at: nullableDate(),
      created_at: createdAt(),
    },
    TABLE_OPTIONS,
  );
  // Paginate a room by id (cursor-based, newest last).
  await qi.addIndex('chat_messages', ['response_id', 'id'], { name: 'chat_messages_room' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('chat_messages');
};
