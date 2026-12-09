import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';

/** Administrative division of Bangladesh (8). Reference data, seeded. */
export class Division extends Model<InferAttributes<Division>, InferCreationAttributes<Division>> {
  declare id: CreationOptional<number>;
  declare nameEn: string;
  declare nameBn: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof Division {
    return Division.init(
      {
        id: { type: DataTypes.SMALLINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        nameEn: { type: DataTypes.STRING(60), allowNull: false, unique: true },
        nameBn: { type: DataTypes.STRING(60), allowNull: false },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'geo_divisions', modelName: 'Division' },
    );
  }
}
