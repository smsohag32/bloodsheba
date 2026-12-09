import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import {
  LANGUAGES,
  PLATFORM_ROLES,
  USER_STATUSES,
  type Language,
  type PlatformRole,
  type UserStatus,
} from '../../shared/domain.js';
import type { DonorProfile } from '../donors/donor-profile.model.js';

/** E.164, e.g. +8801712345678. The API normalizes local formats before saving. */
export const PHONE_E164 = /^\+[1-9]\d{7,14}$/;

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare uuid: CreationOptional<string>;
  declare fullName: string;
  declare phone: string;
  declare email: string | null;
  declare passwordHash: string;
  declare role: CreationOptional<PlatformRole>;
  declare status: CreationOptional<UserStatus>;
  declare preferredLanguage: CreationOptional<Language>;
  declare phoneVerifiedAt: Date | null;
  declare emailVerifiedAt: Date | null;
  declare idVerifiedAt: Date | null;
  declare lastLoginAt: Date | null;
  declare suspendedAt: Date | null;
  declare suspensionReason: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  declare donorProfile?: NonAttribute<DonorProfile>;

  /** Never serialize the password hash, even if a query selected it. */
  override toJSON(): Omit<InferAttributes<User>, 'passwordHash'> {
    const { passwordHash: _omit, ...safe } = this.get({ plain: true }) as InferAttributes<User>;
    return safe;
  }

  static initModel(sequelize: Sequelize): typeof User {
    return User.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        uuid: { type: DataTypes.UUID, allowNull: false, unique: true, defaultValue: DataTypes.UUIDV4 },
        fullName: { type: DataTypes.STRING(120), allowNull: false, validate: { len: [2, 120] } },
        phone: { type: DataTypes.STRING(20), allowNull: false, unique: true, validate: { is: PHONE_E164 } },
        email: { type: DataTypes.STRING(191), allowNull: true, unique: true, validate: { isEmail: true } },
        passwordHash: { type: DataTypes.STRING(255), allowNull: false },
        role: { type: DataTypes.ENUM(...PLATFORM_ROLES), allowNull: false, defaultValue: 'user' },
        status: { type: DataTypes.ENUM(...USER_STATUSES), allowNull: false, defaultValue: 'active' },
        preferredLanguage: { type: DataTypes.ENUM(...LANGUAGES), allowNull: false, defaultValue: 'en' },
        phoneVerifiedAt: { type: DataTypes.DATE, allowNull: true },
        emailVerifiedAt: { type: DataTypes.DATE, allowNull: true },
        idVerifiedAt: { type: DataTypes.DATE, allowNull: true },
        lastLoginAt: { type: DataTypes.DATE, allowNull: true },
        suspendedAt: { type: DataTypes.DATE, allowNull: true },
        suspensionReason: { type: DataTypes.STRING(500), allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      {
        sequelize,
        underscored: true,
        tableName: 'users',
        modelName: 'User',
        paranoid: true,
        defaultScope: { attributes: { exclude: ['passwordHash'] } },
        scopes: { withPassword: { attributes: { include: ['passwordHash'] } } },
      },
    );
  }
}
