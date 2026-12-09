import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  DONATION_VERIFICATION_STATUSES,
  type BloodComponent,
  type BloodGroup,
  type DonationVerificationStatus,
} from '../../shared/domain.js';
import type { BloodBank } from '../blood-banks/blood-bank.model.js';
import type { BloodCamp } from '../camps/blood-camp.model.js';
import type { BloodRequest } from '../requests/blood-request.model.js';
import type { User } from '../users/user.model.js';

/** Basic pre-donation screening flags. Not a medical record. */
export interface ScreeningFlags {
  hemoglobinOk?: boolean;
  bloodPressureOk?: boolean;
  weightOk?: boolean;
  notes?: string;
}

/**
 * One donation. `uuid` is the public id used by certificate QR codes.
 * `bloodGroup` is a snapshot at donation time.
 */
export class DonationLog extends Model<InferAttributes<DonationLog>, InferCreationAttributes<DonationLog>> {
  declare id: CreationOptional<number>;
  declare uuid: CreationOptional<string>;
  declare donorId: ForeignKey<User['id']>;
  declare requestId: ForeignKey<BloodRequest['id']> | null;
  declare campId: ForeignKey<BloodCamp['id']> | null;
  declare bloodBankId: ForeignKey<BloodBank['id']> | null;
  declare bloodGroup: BloodGroup;
  declare component: BloodComponent;
  declare units: CreationOptional<number>;
  declare volumeMl: number | null;
  declare donatedAt: Date;
  declare locationName: string | null;
  declare verificationStatus: CreationOptional<DonationVerificationStatus>;
  declare verifiedById: ForeignKey<User['id']> | null;
  declare verifiedAt: Date | null;
  declare nextEligibleAt: Date | null;
  declare screening: ScreeningFlags | null;
  declare certificateKey: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  static initModel(sequelize: Sequelize): typeof DonationLog {
    return DonationLog.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        uuid: { type: DataTypes.UUID, allowNull: false, unique: true, defaultValue: DataTypes.UUIDV4 },
        bloodGroup: { type: DataTypes.ENUM(...BLOOD_GROUPS), allowNull: false },
        component: { type: DataTypes.ENUM(...BLOOD_COMPONENTS), allowNull: false },
        units: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1, validate: { min: 1 } },
        volumeMl: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
        donatedAt: { type: DataTypes.DATE, allowNull: false },
        locationName: { type: DataTypes.STRING(200), allowNull: true },
        verificationStatus: {
          type: DataTypes.ENUM(...DONATION_VERIFICATION_STATUSES),
          allowNull: false,
          defaultValue: 'pending',
        },
        verifiedAt: { type: DataTypes.DATE, allowNull: true },
        nextEligibleAt: { type: DataTypes.DATE, allowNull: true },
        screening: { type: DataTypes.JSON, allowNull: true },
        certificateKey: { type: DataTypes.STRING(255), allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'donation_logs', modelName: 'DonationLog', paranoid: true },
    );
  }
}
