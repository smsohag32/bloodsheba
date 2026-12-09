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
import { BLOOD_BANK_STATUSES, type BloodBankStatus } from '../../shared/domain.js';
import type { District } from '../geo/district.model.js';
import type { Division } from '../geo/division.model.js';
import type { Upazila } from '../geo/upazila.model.js';
import type { Organization } from '../organizations/organization.model.js';

/**
 * A physical hospital or blood bank facility, owned by a hospital/blood_bank
 * organization. Facility locations are public; unlike donor locations,
 * they are not private.
 */
export class BloodBank extends Model<InferAttributes<BloodBank>, InferCreationAttributes<BloodBank>> {
  declare id: CreationOptional<number>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare name: string;
  declare licenseNumber: string | null;
  declare phone: string | null;
  declare email: string | null;
  declare address: string;
  declare divisionId: ForeignKey<Division['id']>;
  declare districtId: ForeignKey<District['id']>;
  declare upazilaId: ForeignKey<Upazila['id']> | null;
  declare location: GeoPoint;
  declare isOpen24h: CreationOptional<boolean>;
  declare acceptsEmergency: CreationOptional<boolean>;
  declare status: CreationOptional<BloodBankStatus>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  static initModel(sequelize: Sequelize): typeof BloodBank {
    return BloodBank.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(160), allowNull: false, validate: { len: [2, 160] } },
        licenseNumber: { type: DataTypes.STRING(80), allowNull: true },
        phone: { type: DataTypes.STRING(20), allowNull: true },
        email: { type: DataTypes.STRING(191), allowNull: true, validate: { isEmail: true } },
        address: { type: DataTypes.STRING(255), allowNull: false },
        location: { type: DataTypes.GEOMETRY('POINT'), allowNull: false },
        isOpen24h: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        acceptsEmergency: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        status: { type: DataTypes.ENUM(...BLOOD_BANK_STATUSES), allowNull: false, defaultValue: 'active' },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'blood_banks', modelName: 'BloodBank', paranoid: true },
    );
  }
}
