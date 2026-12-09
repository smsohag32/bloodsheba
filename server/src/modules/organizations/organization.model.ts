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
  ORGANIZATION_STATUSES,
  ORGANIZATION_TYPES,
  type OrganizationStatus,
  type OrganizationType,
} from '../../shared/domain.js';
import type { District } from '../geo/district.model.js';
import type { Division } from '../geo/division.model.js';
import type { User } from '../users/user.model.js';

/** URL-safe slug for the organization's custom page, e.g. /org/du-blood-club. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * University clubs, NGOs, volunteer groups, hospitals and blood banks.
 * Hospital and blood-bank organizations own one or more `blood_banks` facilities.
 */
export class Organization extends Model<InferAttributes<Organization>, InferCreationAttributes<Organization>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare name: string;
  declare type: OrganizationType;
  declare description: string | null;
  declare email: string | null;
  declare phone: string | null;
  declare website: string | null;
  declare logoKey: string | null;
  declare divisionId: ForeignKey<Division['id']> | null;
  declare districtId: ForeignKey<District['id']> | null;
  declare address: string | null;
  declare status: CreationOptional<OrganizationStatus>;
  declare verifiedAt: Date | null;
  declare createdById: ForeignKey<User['id']> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  static initModel(sequelize: Sequelize): typeof Organization {
    return Organization.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        slug: {
          type: DataTypes.STRING(80),
          allowNull: false,
          unique: true,
          validate: { is: SLUG_PATTERN, len: [3, 80] },
        },
        name: { type: DataTypes.STRING(160), allowNull: false, validate: { len: [2, 160] } },
        type: { type: DataTypes.ENUM(...ORGANIZATION_TYPES), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        email: { type: DataTypes.STRING(191), allowNull: true, validate: { isEmail: true } },
        phone: { type: DataTypes.STRING(20), allowNull: true },
        website: { type: DataTypes.STRING(255), allowNull: true, validate: { isUrl: true } },
        logoKey: { type: DataTypes.STRING(255), allowNull: true },
        address: { type: DataTypes.STRING(255), allowNull: true },
        status: { type: DataTypes.ENUM(...ORGANIZATION_STATUSES), allowNull: false, defaultValue: 'pending' },
        verifiedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'organizations', modelName: 'Organization', paranoid: true },
    );
  }
}
