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
import type { User } from '../users/user.model.js';

/**
 * Stores SHA-256 hashes of opaque refresh tokens. `familyId` links every token
 * rotated from the same login session so reuse of an already-rotated token can
 * revoke the entire family immediately.
 */
export class RefreshToken extends Model<
  InferAttributes<RefreshToken>,
  InferCreationAttributes<RefreshToken>
> {
  declare id: CreationOptional<number>;
  declare userId: ForeignKey<User['id']>;
  declare familyId: string;
  declare tokenHash: string;
  declare replacedById: ForeignKey<RefreshToken['id']> | null;
  declare userAgent: string | null;
  declare ipAddress: string | null;
  declare expiresAt: Date;
  declare revokedAt: Date | null;
  declare createdAt: CreationOptional<Date>;

  declare user?: NonAttribute<User>;

  override toJSON(): Omit<InferAttributes<RefreshToken>, 'tokenHash'> {
    const { tokenHash: _omit, ...safe } = this.get({ plain: true }) as InferAttributes<RefreshToken>;
    return safe;
  }

  static initModel(sequelize: Sequelize): typeof RefreshToken {
    return RefreshToken.init(
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        familyId: { type: DataTypes.UUID, allowNull: false },
        tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
        userAgent: { type: DataTypes.STRING(255), allowNull: true },
        ipAddress: { type: DataTypes.STRING(45), allowNull: true },
        expiresAt: { type: DataTypes.DATE, allowNull: false },
        revokedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
      },
      {
        sequelize,
        underscored: true,
        tableName: 'refresh_tokens',
        modelName: 'RefreshToken',
        updatedAt: false,
      },
    );
  }
}
