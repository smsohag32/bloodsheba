import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { Division } from './division.model.js';

/** District (zila) of Bangladesh (64). Reference data, seeded. */
export class District extends Model<InferAttributes<District>, InferCreationAttributes<District>> {
  declare id: CreationOptional<number>;
  declare divisionId: ForeignKey<Division['id']>;
  declare nameEn: string;
  declare nameBn: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof District {
    return District.init(
      {
        id: { type: DataTypes.SMALLINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        nameEn: { type: DataTypes.STRING(60), allowNull: false },
        nameBn: { type: DataTypes.STRING(60), allowNull: false },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'geo_districts', modelName: 'District' },
    );
  }
}
