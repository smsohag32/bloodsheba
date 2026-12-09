import { type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, enumOf, fk, nullableDate, pk, timestamps, uuidColumn } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'camp_registrations',
    {
      id: pk(),
      camp_id: fk('blood_camps', { onDelete: 'CASCADE' }),
      user_id: fk('users', { onDelete: 'CASCADE' }),
      status: {
        type: enumOf('registered', 'checked_in', 'donated', 'cancelled', 'no_show'),
        allowNull: false,
        defaultValue: 'registered',
      },
      checkin_token: uuidColumn(),
      checked_in_at: nullableDate(),
      checked_in_by_id: fk('users', { onDelete: 'SET NULL' }),
      donation_log_id: fk('donation_logs', { onDelete: 'SET NULL' }),
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('camp_registrations', ['camp_id', 'user_id'], {
    name: 'camp_registrations_camp_user_unique',
    unique: true,
  });
  await qi.addIndex('camp_registrations', ['camp_id', 'status'], { name: 'camp_registrations_attendance' });
  await qi.addIndex('camp_registrations', ['user_id', 'status'], { name: 'camp_registrations_user' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('camp_registrations');
};
