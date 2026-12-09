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
  RESPONSE_SOURCES,
  RESPONSE_STATUSES,
  type ResponseSource,
  type ResponseStatus,
} from '../../shared/domain.js';
import type { User } from '../users/user.model.js';
import type { BloodRequest } from './blood-request.model.js';

/**
 * One donor's involvement in one request: notified → accepted → on_the_way →
 * at_hospital → donated. Each response is also a private chat room between
 * the requester and that donor. `contactRevealedAt` records when masked phone
 * numbers were shared (only after acceptance).
 */
export class RequestResponse extends Model<
  InferAttributes<RequestResponse>,
  InferCreationAttributes<RequestResponse>
> {
  declare id: CreationOptional<number>;
  declare requestId: ForeignKey<BloodRequest['id']>;
  declare donorId: ForeignKey<User['id']>;
  declare status: CreationOptional<ResponseStatus>;
  declare source: CreationOptional<ResponseSource>;
  declare distanceKm: number | null;
  declare notifiedAt: Date | null;
  declare respondedAt: Date | null;
  declare etaMinutes: number | null;
  declare etaUpdatedAt: Date | null;
  declare arrivedAt: Date | null;
  declare donatedAt: Date | null;
  declare contactRevealedAt: Date | null;
  declare declineReason: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof RequestResponse {
    return RequestResponse.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        status: { type: DataTypes.ENUM(...RESPONSE_STATUSES), allowNull: false, defaultValue: 'notified' },
        source: { type: DataTypes.ENUM(...RESPONSE_SOURCES), allowNull: false, defaultValue: 'notification' },
        distanceKm: {
          type: DataTypes.DECIMAL(6, 2),
          allowNull: true,
          get(this: RequestResponse) {
            const raw = this.getDataValue('distanceKm') as unknown;
            return raw === null || raw === undefined ? null : Number(raw);
          },
        },
        notifiedAt: { type: DataTypes.DATE, allowNull: true },
        respondedAt: { type: DataTypes.DATE, allowNull: true },
        etaMinutes: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
        etaUpdatedAt: { type: DataTypes.DATE, allowNull: true },
        arrivedAt: { type: DataTypes.DATE, allowNull: true },
        donatedAt: { type: DataTypes.DATE, allowNull: true },
        contactRevealedAt: { type: DataTypes.DATE, allowNull: true },
        declineReason: { type: DataTypes.STRING(255), allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'request_responses', modelName: 'RequestResponse' },
    );
  }
}
