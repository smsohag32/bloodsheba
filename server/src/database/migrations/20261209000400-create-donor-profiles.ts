import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import {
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
} from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'donor_profiles',
    {
      id: pk(),
      user_id: { ...fk('users', { onDelete: 'CASCADE' }), unique: true },
      blood_group: { type: enumOf(...BLOOD_GROUPS_V1), allowNull: false },
      gender: { type: enumOf(...GENDERS_V1), allowNull: true },
      date_of_birth: { type: DataTypes.DATEONLY, allowNull: true },
      weight_kg: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
      division_id: fk('geo_divisions', { onDelete: 'RESTRICT', type: 'smallint' }),
      district_id: fk('geo_districts', { onDelete: 'RESTRICT', type: 'smallint' }),
      upazila_id: fk('geo_upazilas', { onDelete: 'SET NULL', type: 'smallint' }),
      address_line: { type: DataTypes.STRING(255), allowNull: true },
      is_available: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      eligibility_status: {
        type: enumOf('eligible', 'cooldown', 'deferred', 'ineligible'),
        allowNull: false,
        defaultValue: 'eligible',
      },
      last_donated_at: nullableDate(),
      next_eligible_at: nullableDate(),
      deferral_reason: { type: DataTypes.STRING(255), allowNull: true },
      deferral_until: nullableDate(),
      total_donations: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      show_on_map: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      allow_emergency_sms: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      regular_donor_verified_at: nullableDate(),
      ...timestamps(),
      ...softDelete(),
    },
    TABLE_OPTIONS,
  );
  // Exact home location: private, used only for radius search.
  await addPointColumn(qi, 'donor_profiles', 'location', 'address_line');

  // Donor search: group + eligibility + availability, optionally by area.
  await qi.addIndex('donor_profiles', ['blood_group', 'eligibility_status', 'is_available'], {
    name: 'donor_profiles_search',
  });
  await qi.addIndex('donor_profiles', ['district_id', 'blood_group', 'eligibility_status'], {
    name: 'donor_profiles_district_search',
  });
  await qi.addIndex('donor_profiles', ['upazila_id', 'blood_group'], { name: 'donor_profiles_upazila_search' });
  // Cooldown reactivation job: "who becomes eligible before now?"
  await qi.addIndex('donor_profiles', ['eligibility_status', 'next_eligible_at'], {
    name: 'donor_profiles_reactivation',
  });
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.dropTable('donor_profiles');
};
