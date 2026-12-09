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
  NOTIFICATION_CHANNELS,
  NOTIFICATION_STATUSES,
  type NotificationChannel,
  type NotificationStatus,
} from '../../shared/domain.js';
import type { User } from '../users/user.model.js';

/**
 * Delivery record for every outbound notification, across all channels.
 * `idempotencyKey` (e.g. "request:42:tier:1:user:7:sms") guarantees an
 * emergency broadcast never sends the same message twice, even when jobs retry.
 * `recipientMasked` stores a masked destination only; the message body is not stored.
 */
export class NotificationLog extends Model<
  InferAttributes<NotificationLog>,
  InferCreationAttributes<NotificationLog>
> {
  declare id: CreationOptional<number>;
  declare userId: ForeignKey<User['id']> | null;
  declare channel: NotificationChannel;
  declare provider: string;
  declare recipientMasked: string | null;
  declare eventType: string;
  declare template: string | null;
  declare referenceType: string | null;
  declare referenceId: number | null;
  declare idempotencyKey: string;
  declare status: CreationOptional<NotificationStatus>;
  declare providerMessageId: string | null;
  declare attempts: CreationOptional<number>;
  declare lastError: string | null;
  declare cost: number | null;
  declare costCurrency: string | null;
  declare sentAt: Date | null;
  declare deliveredAt: Date | null;
  declare failedAt: Date | null;
  declare metadata: Record<string, unknown> | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof NotificationLog {
    return NotificationLog.init(
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        channel: { type: DataTypes.ENUM(...NOTIFICATION_CHANNELS), allowNull: false },
        provider: { type: DataTypes.STRING(40), allowNull: false },
        recipientMasked: { type: DataTypes.STRING(191), allowNull: true },
        eventType: { type: DataTypes.STRING(60), allowNull: false },
        template: { type: DataTypes.STRING(80), allowNull: true },
        referenceType: { type: DataTypes.STRING(40), allowNull: true },
        referenceId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
        idempotencyKey: { type: DataTypes.STRING(160), allowNull: false, unique: true },
        status: { type: DataTypes.ENUM(...NOTIFICATION_STATUSES), allowNull: false, defaultValue: 'queued' },
        providerMessageId: { type: DataTypes.STRING(120), allowNull: true },
        attempts: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
        lastError: { type: DataTypes.STRING(500), allowNull: true },
        cost: {
          type: DataTypes.DECIMAL(10, 4),
          allowNull: true,
          get(this: NotificationLog) {
            const raw = this.getDataValue('cost') as unknown;
            return raw === null || raw === undefined ? null : Number(raw);
          },
        },
        costCurrency: { type: DataTypes.CHAR(3), allowNull: true },
        sentAt: { type: DataTypes.DATE, allowNull: true },
        deliveredAt: { type: DataTypes.DATE, allowNull: true },
        failedAt: { type: DataTypes.DATE, allowNull: true },
        metadata: { type: DataTypes.JSON, allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'notification_logs', modelName: 'NotificationLog' },
    );
  }
}
