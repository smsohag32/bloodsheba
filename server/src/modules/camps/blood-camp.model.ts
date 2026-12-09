import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { GeoPoint } from '../../database/geo.js';
import { CAMP_STATUSES, type CampStatus } from '../../shared/domain.js';
import type { District } from '../geo/district.model.js';
import type { Division } from '../geo/division.model.js';
import type { Organization } from '../organizations/organization.model.js';
import type { User } from '../users/user.model.js';

/** A blood donation campaign organized by an organization. */
export class BloodCamp extends Model<InferAttributes<BloodCamp>, InferCreationAttributes<BloodCamp>> {
  declare id: CreationOptional<number>;
  declare uuid: CreationOptional<string>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare title: string;
  declare description: string | null;
  declare venueName: string;
  declare address: string | null;
  declare divisionId: ForeignKey<Division['id']>;
  declare districtId: ForeignKey<District['id']>;
  declare location: GeoPoint;
  declare startsAt: Date;
  declare endsAt: Date;
  declare targetDonors: number | null;
  declare status: CreationOptional<CampStatus>;
  declare createdById: ForeignKey<User['id']> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  static initModel(sequelize: Sequelize): typeof BloodCamp {
    return BloodCamp.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        uuid: { type: DataTypes.UUID, allowNull: false, unique: true, defaultValue: DataTypes.UUIDV4 },
        title: { type: DataTypes.STRING(160), allowNull: false, validate: { len: [3, 160] } },
        description: { type: DataTypes.TEXT, allowNull: true },
        venueName: { type: DataTypes.STRING(160), allowNull: false },
        address: { type: DataTypes.STRING(255), allowNull: true },
        location: { type: DataTypes.GEOMETRY('POINT'), allowNull: false },
        startsAt: { type: DataTypes.DATE, allowNull: false },
        endsAt: {
          type: DataTypes.DATE,
          allowNull: false,
          validate: {
            afterStart(this: BloodCamp, value: Date) {
              if (this.startsAt && new Date(value) <= new Date(this.startsAt)) {
                throw new Error('endsAt must be after startsAt');
              }
            },
          },
        },
        targetDonors: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
        status: { type: DataTypes.ENUM(...CAMP_STATUSES), allowNull: false, defaultValue: 'draft' },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'blood_camps', modelName: 'BloodCamp', paranoid: true },
    );
  }
}
