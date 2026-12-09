import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import {
  BLOOD_COMPONENTS_V1,
  BLOOD_GROUPS_V1,
  GENDERS_V1,
  TABLE_OPTIONS,
  addPointColumn,
  enumOf,
  fk,
  nullableDate,
  pk,
  softDelete,
  timestamps,
  uuidColumn,
} from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'blood_requests',
    {
      id: pk(),
      uuid: uuidColumn(),
      requester_id: fk('users', { onDelete: 'RESTRICT' }),
      patient_name: { type: DataTypes.STRING(120), allowNull: false },
      patient_age: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true },
      patient_gender: { type: enumOf(...GENDERS_V1), allowNull: true },
      medical_condition: { type: DataTypes.STRING(255), allowNull: true },
      blood_group: { type: enumOf(...BLOOD_GROUPS_V1), allowNull: false },
      component: { type: enumOf(...BLOOD_COMPONENTS_V1), allowNull: false },
      units_required: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
      units_fulfilled: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      allow_compatible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      hospital_name: { type: DataTypes.STRING(160), allowNull: false },
      blood_bank_id: fk('blood_banks', { onDelete: 'SET NULL' }),
      hospital_address: { type: DataTypes.STRING(255), allowNull: true },
      division_id: fk('geo_divisions', { onDelete: 'RESTRICT', type: 'smallint' }),
      district_id: fk('geo_districts', { onDelete: 'RESTRICT', type: 'smallint' }),
      upazila_id: fk('geo_upazilas', { onDelete: 'SET NULL', type: 'smallint' }),
      urgency: { type: enumOf('critical', 'urgent', 'standard'), allowNull: false },
      required_by: { type: DataTypes.DATE, allowNull: false },
      contact_phone: { type: DataTypes.STRING(20), allowNull: false },
      prescription_file_key: { type: DataTypes.STRING(255), allowNull: true },
      status: {
        type: enumOf('open', 'donor_assigned', 'fulfilled', 'expired', 'cancelled'),
        allowNull: false,
        defaultValue: 'open',
      },
      escalation_tier: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      last_escalated_at: nullableDate(),
      fulfilled_at: nullableDate(),
      expired_at: nullableDate(),
      cancelled_at: nullableDate(),
      cancellation_reason: { type: DataTypes.STRING(255), allowNull: true },
      chat_archived_at: nullableDate(),
      // Client-generated key: a double-tapped "Submit" never creates two requests.
      idempotency_key: { type: DataTypes.STRING(64), allowNull: true, unique: true },
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  await addPointColumn(qi, 'blood_requests', 'location', 'upazila_id');
  await qi.sequelize.query(
    'ALTER TABLE `blood_requests` ADD CONSTRAINT `blood_requests_units_check` ' +
      'CHECK (`units_required` BETWEEN 1 AND 20 AND `escalation_tier` <= 3)',
  );

  // Public emergency feed: open requests by urgency and deadline.
  await qi.addIndex('blood_requests', ['status', 'urgency', 'required_by'], { name: 'blood_requests_feed' });
  await qi.addIndex('blood_requests', ['district_id', 'status', 'blood_group'], {
    name: 'blood_requests_district_feed',
  });
  await qi.addIndex('blood_requests', ['requester_id', 'created_at'], { name: 'blood_requests_requester' });
  // Escalation worker: open requests due for the next tier.
  await qi.addIndex('blood_requests', ['status', 'escalation_tier', 'last_escalated_at'], {
    name: 'blood_requests_escalation',
  });

  await qi.createTable(
    'request_responses',
    {
      id: pk(),
      request_id: fk('blood_requests', { onDelete: 'CASCADE' }),
      donor_id: fk('users', { onDelete: 'CASCADE' }),
      status: {
        type: enumOf(
          'notified',
          'accepted',
          'declined',
          'on_the_way',
          'at_hospital',
          'donated',
          'cancelled',
          'no_show',
        ),
        allowNull: false,
        defaultValue: 'notified',
      },
      source: { type: enumOf('notification', 'search', 'self'), allowNull: false, defaultValue: 'notification' },
      distance_km: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
      notified_at: nullableDate(),
      responded_at: nullableDate(),
      eta_minutes: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
      eta_updated_at: nullableDate(),
      arrived_at: nullableDate(),
      donated_at: nullableDate(),
      contact_revealed_at: nullableDate(),
      decline_reason: { type: DataTypes.STRING(255), allowNull: true },
      ...timestamps(),
    },
    TABLE_OPTIONS,
  );
  // One response row per donor per request (also makes notifying idempotent).
  await qi.addIndex('request_responses', ['request_id', 'donor_id'], {
    name: 'request_responses_request_donor_unique',
    unique: true,
  });
  await qi.addIndex('request_responses', ['request_id', 'status'], { name: 'request_responses_request_status' });
  await qi.addIndex('request_responses', ['donor_id', 'status'], { name: 'request_responses_donor_status' });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('request_responses');
  await qi.dropTable('blood_requests');
};
