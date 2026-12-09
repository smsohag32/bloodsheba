import { DataTypes, Sequelize, type ModelAttributeColumnOptions, type QueryInterface } from 'sequelize';

/**
 * Small building blocks so every migration produces the same column shapes.
 * Migrations must stay frozen once applied: never change a helper in a way that
 * would alter what an already-applied migration creates.
 */

export const TABLE_OPTIONS = {
  engine: 'InnoDB',
  charset: 'utf8mb4',
  collate: 'utf8mb4_0900_ai_ci',
} as const;

type Column = ModelAttributeColumnOptions;

export const pk = (type: 'int' | 'smallint' | 'bigint' = 'int'): Column => ({
  type:
    type === 'bigint'
      ? DataTypes.BIGINT.UNSIGNED
      : type === 'smallint'
        ? DataTypes.SMALLINT.UNSIGNED
        : DataTypes.INTEGER.UNSIGNED,
  autoIncrement: true,
  primaryKey: true,
  allowNull: false,
});

export const uuidColumn = (): Column => ({ type: 'CHAR(36)', allowNull: false, unique: true });

type OnDelete = 'CASCADE' | 'RESTRICT' | 'SET NULL';

interface FkOptions {
  allowNull?: boolean;
  onDelete: OnDelete;
  type?: 'int' | 'smallint';
}

/** Foreign-key column. SET NULL implies a nullable column. */
export const fk = (table: string, { allowNull, onDelete, type = 'int' }: FkOptions): Column => ({
  type: type === 'smallint' ? DataTypes.SMALLINT.UNSIGNED : DataTypes.INTEGER.UNSIGNED,
  allowNull: onDelete === 'SET NULL' ? true : (allowNull ?? false),
  references: { model: table, key: 'id' },
  onDelete,
  onUpdate: 'CASCADE',
});

export const nullableDate = (): Column => ({ type: DataTypes.DATE, allowNull: true });

export const createdAt = (): Column => ({
  type: DataTypes.DATE,
  allowNull: false,
  defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
});

export const timestamps = (): Record<'created_at' | 'updated_at', Column> => ({
  created_at: createdAt(),
  updated_at: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
  },
});

export const softDelete = (): Record<'deleted_at', Column> => ({ deleted_at: nullableDate() });

/**
 * Adds a `POINT NOT NULL SRID 0` column (x = lng, y = lat) plus a SPATIAL index.
 * The SRID attribute makes the column SRID-restricted, which MySQL requires
 * before it will use the spatial index.
 */
export async function addPointColumn(
  qi: QueryInterface,
  table: string,
  column: string,
  after: string,
): Promise<void> {
  await qi.sequelize.query(
    `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` POINT NOT NULL SRID 0 AFTER \`${after}\``,
  );
  await qi.sequelize.query(
    `ALTER TABLE \`${table}\` ADD SPATIAL INDEX \`${table}_${column}_spatial\` (\`${column}\`)`,
  );
}

export const enumOf = (...values: string[]) => DataTypes.ENUM(...values);

// Frozen snapshots of the enum values as first released. A later migration that
// extends an enum defines its own new list; never edit these.
export const BLOOD_GROUPS_V1 = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const BLOOD_COMPONENTS_V1 = ['whole_blood', 'packed_rbc', 'platelets', 'plasma'];
export const GENDERS_V1 = ['male', 'female', 'other'];
