import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { CAMP_REGISTRATION_STATUSES, type CampRegistrationStatus } from '../../shared/domain.js';
import type { DonationLog } from '../donors/donation-log.model.js';
import type { User } from '../users/user.model.js';
import type { BloodCamp } from './blood-camp.model.js';

/**
 * A donor's registration for a camp. `checkinToken` is the opaque, random value
 * encoded in the attendee's QR code. It reveals nothing about the donor.
 */
export class CampRegistration extends Model<
  InferAttributes<CampRegistration>,
  InferCreationAttributes<CampRegistration>
> {
  declare id: CreationOptional<number>;
  declare campId: ForeignKey<BloodCamp['id']>;
  declare userId: ForeignKey<User['id']>;
  declare status: CreationOptional<CampRegistrationStatus>;
  declare checkinToken: CreationOptional<string>;
  declare checkedInAt: Date | null;
  declare checkedInById: ForeignKey<User['id']> | null;
  declare donationLogId: ForeignKey<DonationLog['id']> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof CampRegistration {
    return CampRegistration.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        status: {
          type: DataTypes.ENUM(...CAMP_REGISTRATION_STATUSES),
          allowNull: false,
          defaultValue: 'registered',
        },
        checkinToken: {
          type: DataTypes.UUID,
          allowNull: false,
          unique: true,
          defaultValue: DataTypes.UUIDV4,
        },
        checkedInAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'camp_registrations', modelName: 'CampRegistration' },
    );
  }
}
