import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';

/**
 * Immutable administrative audit trail. Database triggers reject every UPDATE
 * and DELETE on this table (see the audit-log migration).
 *
 * `actorId` deliberately has no foreign key: the trail must stay intact and
 * unchanged even if the referenced user row is ever removed. `actorRole` is a
 * snapshot taken at the time of the action. `changes` must never contain
 * secrets (password hashes, tokens).
 */
export class AuditLog extends Model<InferAttributes<AuditLog>, InferCreationAttributes<AuditLog>> {
  declare id: CreationOptional<number>;
  declare actorId: number | null;
  declare actorRole: string | null;
  declare action: string;
  declare entityType: string;
  declare entityId: string | null;
  declare changes: Record<string, unknown> | null;
  declare ipAddress: string | null;
  declare userAgent: string | null;
  declare correlationId: string | null;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof AuditLog {
    return AuditLog.init(
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        actorId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
        actorRole: { type: DataTypes.STRING(40), allowNull: true },
        action: { type: DataTypes.STRING(80), allowNull: false },
        entityType: { type: DataTypes.STRING(40), allowNull: false },
        entityId: { type: DataTypes.STRING(64), allowNull: true },
        changes: { type: DataTypes.JSON, allowNull: true },
        ipAddress: { type: DataTypes.STRING(45), allowNull: true },
        userAgent: { type: DataTypes.STRING(255), allowNull: true },
        correlationId: { type: DataTypes.STRING(64), allowNull: true },
        createdAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'audit_logs', modelName: 'AuditLog', updatedAt: false },
    );
  }
}
