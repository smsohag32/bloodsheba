import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { District } from './district.model.js';

/**
 * Upazila / thana. The table exists so searches can filter by it, but it is
 * not seeded: rows must be imported from an authoritative dataset (BBS).
 */
export class Upazila extends Model<InferAttributes<Upazila>, InferCreationAttributes<Upazila>> {
  declare id: CreationOptional<number>;
  declare districtId: ForeignKey<District['id']>;
  declare nameEn: string;
  declare nameBn: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof Upazila {
    return Upazila.init(
      {
        id: { type: DataTypes.SMALLINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        nameEn: { type: DataTypes.STRING(80), allowNull: false },
        nameBn: { type: DataTypes.STRING(80), allowNull: false },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'geo_upazilas', modelName: 'Upazila' },
    );
  }
}
