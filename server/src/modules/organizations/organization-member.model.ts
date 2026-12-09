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
  MEMBERSHIP_STATUSES,
  ORGANIZATION_MEMBER_ROLES,
  type MembershipStatus,
  type OrganizationMemberRole,
} from '../../shared/domain.js';
import type { User } from '../users/user.model.js';
import type { Organization } from './organization.model.js';

/**
 * A user's role within one organization. Hospital managers and club admins are
 * members with role manager, admin or owner. `endorsedAt` powers the
 * "Club Endorsed" badge.
 */
export class OrganizationMember extends Model<
  InferAttributes<OrganizationMember>,
  InferCreationAttributes<OrganizationMember>
> {
  declare id: CreationOptional<number>;
  declare organizationId: ForeignKey<Organization['id']>;
  declare userId: ForeignKey<User['id']>;
  declare role: CreationOptional<OrganizationMemberRole>;
  declare status: CreationOptional<MembershipStatus>;
  declare memberCode: string | null;
  declare joinedAt: Date | null;
  declare endorsedAt: Date | null;
  declare endorsedById: ForeignKey<User['id']> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof OrganizationMember {
    return OrganizationMember.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        role: { type: DataTypes.ENUM(...ORGANIZATION_MEMBER_ROLES), allowNull: false, defaultValue: 'member' },
        status: { type: DataTypes.ENUM(...MEMBERSHIP_STATUSES), allowNull: false, defaultValue: 'active' },
        memberCode: { type: DataTypes.STRING(50), allowNull: true },
        joinedAt: { type: DataTypes.DATE, allowNull: true },
        endorsedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'organization_members', modelName: 'OrganizationMember' },
    );
  }
}
