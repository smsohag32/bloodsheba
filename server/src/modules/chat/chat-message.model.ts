import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { CHAT_MESSAGE_TYPES, type ChatMessageType } from '../../shared/domain.js';
import type { RequestResponse } from '../requests/request-response.model.js';
import type { User } from '../users/user.model.js';

export const CHAT_MESSAGE_MAX_LENGTH = 2000;

/**
 * A message in the private room between a requester and one donor. The room
 * is the request_response. Messages are immutable: no edits, so no updatedAt.
 */
export class ChatMessage extends Model<InferAttributes<ChatMessage>, InferCreationAttributes<ChatMessage>> {
  declare id: CreationOptional<number>;
  declare responseId: ForeignKey<RequestResponse['id']>;
  declare senderId: ForeignKey<User['id']> | null;
  declare type: CreationOptional<ChatMessageType>;
  declare body: string;
  declare quickAction: string | null;
  declare deliveredAt: Date | null;
  declare readAt: Date | null;
  declare createdAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof ChatMessage {
    return ChatMessage.init(
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        type: { type: DataTypes.ENUM(...CHAT_MESSAGE_TYPES), allowNull: false, defaultValue: 'text' },
        body: {
          type: DataTypes.TEXT,
          allowNull: false,
          validate: { len: [1, CHAT_MESSAGE_MAX_LENGTH] },
        },
        quickAction: { type: DataTypes.STRING(40), allowNull: true },
        deliveredAt: { type: DataTypes.DATE, allowNull: true },
        readAt: { type: DataTypes.DATE, allowNull: true },
        createdAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'chat_messages', modelName: 'ChatMessage', updatedAt: false },
    );
  }
}
