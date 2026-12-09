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
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
} from '../../shared/domain.js';
import type { User } from '../users/user.model.js';

/**
 * A user report (fake number, broker/scam, fake request, …) for the moderation
 * queue. `targetType` + `targetId` point at the reported entity;
 * `reportedUserId` is set whenever a person is responsible, for fast lookups.
 */
export class Report extends Model<InferAttributes<Report>, InferCreationAttributes<Report>> {
  declare id: CreationOptional<number>;
  declare reporterId: ForeignKey<User['id']> | null;
  declare reportedUserId: ForeignKey<User['id']> | null;
  declare targetType: ReportTargetType;
  declare targetId: number;
  declare reason: ReportReason;
  declare description: string | null;
  declare status: CreationOptional<ReportStatus>;
  declare assignedToId: ForeignKey<User['id']> | null;
  declare resolvedById: ForeignKey<User['id']> | null;
  declare resolutionNote: string | null;
  declare resolvedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof Report {
    return Report.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        targetType: { type: DataTypes.ENUM(...REPORT_TARGET_TYPES), allowNull: false },
        targetId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
        reason: { type: DataTypes.ENUM(...REPORT_REASONS), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true, validate: { len: [0, 2000] } },
        status: { type: DataTypes.ENUM(...REPORT_STATUSES), allowNull: false, defaultValue: 'open' },
        resolutionNote: { type: DataTypes.STRING(1000), allowNull: true },
        resolvedAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'reports', modelName: 'Report' },
    );
  }
}
