import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import type { GeoPoint } from '../../database/geo.js';
import {
  BLOOD_GROUPS,
  ELIGIBILITY_STATUSES,
  GENDERS,
  type BloodGroup,
  type EligibilityStatus,
  type Gender,
} from '../../shared/domain.js';
import type { District } from '../geo/district.model.js';
import type { Division } from '../geo/division.model.js';
import type { Upazila } from '../geo/upazila.model.js';
import type { User } from '../users/user.model.js';

/**
 * Donor capability of a user (1:1). PRIVATE fields: `location` (exact home
 * coordinates), `addressLine`, `dateOfBirth`, `weightKg`. API responses must
 * expose only an approximate location and never these fields directly.
 */
export class DonorProfile extends Model<
  InferAttributes<DonorProfile>,
  InferCreationAttributes<DonorProfile>
> {
  declare id: CreationOptional<number>;
  declare userId: ForeignKey<User['id']>;
  declare bloodGroup: BloodGroup;
  declare gender: Gender | null;
  declare dateOfBirth: string | null;
  declare weightKg: number | null;
  declare divisionId: ForeignKey<Division['id']>;
  declare districtId: ForeignKey<District['id']>;
  declare upazilaId: ForeignKey<Upazila['id']> | null;
  declare addressLine: string | null;
  declare location: GeoPoint;
  declare isAvailable: CreationOptional<boolean>;
  declare eligibilityStatus: CreationOptional<EligibilityStatus>;
  declare lastDonatedAt: Date | null;
  declare nextEligibleAt: Date | null;
  declare deferralReason: string | null;
  declare deferralUntil: Date | null;
  declare totalDonations: CreationOptional<number>;
  declare showOnMap: CreationOptional<boolean>;
  declare allowEmergencySms: CreationOptional<boolean>;
  declare regularDonorVerifiedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  declare user?: NonAttribute<User>;

  static initModel(sequelize: Sequelize): typeof DonorProfile {
    return DonorProfile.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        bloodGroup: { type: DataTypes.ENUM(...BLOOD_GROUPS), allowNull: false },
        gender: { type: DataTypes.ENUM(...GENDERS), allowNull: true },
        dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
        weightKg: {
          type: DataTypes.DECIMAL(5, 2),
          allowNull: true,
          validate: { min: 20, max: 300 },
          // mysql2 returns DECIMAL as a string; expose a number.
          get(this: DonorProfile) {
            const raw = this.getDataValue('weightKg') as unknown;
            return raw === null || raw === undefined ? null : Number(raw);
          },
        },
        addressLine: { type: DataTypes.STRING(255), allowNull: true },
        location: { type: DataTypes.GEOMETRY('POINT'), allowNull: false },
        isAvailable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        eligibilityStatus: {
          type: DataTypes.ENUM(...ELIGIBILITY_STATUSES),
          allowNull: false,
          defaultValue: 'eligible',
        },
        lastDonatedAt: { type: DataTypes.DATE, allowNull: true },
        nextEligibleAt: { type: DataTypes.DATE, allowNull: true },
        deferralReason: { type: DataTypes.STRING(255), allowNull: true },
        deferralUntil: { type: DataTypes.DATE, allowNull: true },
        totalDonations: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        showOnMap: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        allowEmergencySms: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        regularDonorVerifiedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'donor_profiles', modelName: 'DonorProfile', paranoid: true },
    );
  }
}
