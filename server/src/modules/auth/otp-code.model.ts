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
import {
  OTP_CHANNELS,
  OTP_PURPOSES,
  type OtpChannel,
  type OtpPurpose,
} from '../../shared/domain.js';
import type { User } from '../users/user.model.js';

/**
 * One-time verification codes stored as HMAC/SHA-256 digests with attempt limits
 * and short expiry windows. Plaintext codes are never persisted.
 */
export class OtpCode extends Model<InferAttributes<OtpCode>, InferCreationAttributes<OtpCode>> {
  declare id: CreationOptional<number>;
  declare userId: ForeignKey<User['id']> | null;
  declare target: string;
  declare channel: OtpChannel;
  declare purpose: OtpPurpose;
  declare codeHash: string;
  declare attempts: CreationOptional<number>;
  declare maxAttempts: CreationOptional<number>;
  declare expiresAt: Date;
  declare consumedAt: Date | null;
  declare createdAt: CreationOptional<Date>;

  declare user?: NonAttribute<User>;

  override toJSON(): Omit<InferAttributes<OtpCode>, 'codeHash'> {
    const { codeHash: _omit, ...safe } = this.get({ plain: true }) as InferAttributes<OtpCode>;
    return safe;
  }

  static initModel(sequelize: Sequelize): typeof OtpCode {
    return OtpCode.init(
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        target: { type: DataTypes.STRING(191), allowNull: false },
        channel: { type: DataTypes.ENUM(...OTP_CHANNELS), allowNull: false },
        purpose: { type: DataTypes.ENUM(...OTP_PURPOSES), allowNull: false },
        codeHash: { type: DataTypes.STRING(64), allowNull: false },
        attempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
        maxAttempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 5 },
        expiresAt: { type: DataTypes.DATE, allowNull: false },
        consumedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
      },
      {
        sequelize,
        underscored: true,
        tableName: 'otp_codes',
        modelName: 'OtpCode',
        updatedAt: false,
      },
    );
  }
}
