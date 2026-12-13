import type { ChatMessageType, RequestStatus, ResponseStatus } from '../../shared/domain.js';
import { BloodRequest } from '../requests/blood-request.model.js';
import { RequestResponse } from '../requests/request-response.model.js';
import { User } from '../users/user.model.js';
import { ChatMessage } from './chat-message.model.js';

export interface ChatRoomContext {
  responseId: number;
  requestId: number;
  requestUuid: string;
  requestStatus: RequestStatus;
  chatArchivedAt: Date | null;
  requesterId: number;
  requesterName: string;
  donorId: number;
  donorName: string;
  responseStatus: ResponseStatus;
}

export interface ChatMessageRecord {
  id: number;
  responseId: number;
  senderId: number | null;
  type: ChatMessageType;
  body: string;
  quickAction: string | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface ChatRepository {
  getRoomContext(responseId: number): Promise<ChatRoomContext | null>;
  listMessages(responseId: number, limit?: number): Promise<ChatMessageRecord[]>;
  createMessage(input: {
    responseId: number;
    senderId: number | null;
    type: ChatMessageType;
    body: string;
    quickAction: string | null;
    deliveredAt: Date;
  }): Promise<ChatMessageRecord>;
}

function toMessageRecord(row: ChatMessage): ChatMessageRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    responseId: plain.responseId,
    senderId: plain.senderId,
    type: plain.type,
    body: plain.body,
    quickAction: plain.quickAction,
    deliveredAt: plain.deliveredAt,
    readAt: plain.readAt,
    createdAt: plain.createdAt,
  };
}

export class SequelizeChatRepository implements ChatRepository {
  async getRoomContext(responseId: number): Promise<ChatRoomContext | null> {
    const row = (await RequestResponse.findByPk(responseId, {
      include: [
        {
          model: BloodRequest,
          as: 'request',
          required: true,
          include: [{ model: User, as: 'requester', attributes: ['id', 'fullName'] }],
        },
        { model: User, as: 'donor', attributes: ['id', 'fullName'] },
      ],
    })) as
      | (RequestResponse & {
          request?: BloodRequest & { requester?: User };
          donor?: User;
        })
      | null;

    if (!row || !row.request) return null;

    return {
      responseId: row.id,
      requestId: row.requestId,
      requestUuid: row.request.uuid,
      requestStatus: row.request.status,
      chatArchivedAt: row.request.chatArchivedAt,
      requesterId: row.request.requesterId,
      requesterName: row.request.requester?.fullName ?? 'Requester',
      donorId: row.donorId,
      donorName: row.donor?.fullName ?? 'Donor',
      responseStatus: row.status,
    };
  }

  async listMessages(responseId: number, limit = 100): Promise<ChatMessageRecord[]> {
    const rows = await ChatMessage.findAll({
      where: { responseId },
      order: [['createdAt', 'ASC']],
      limit,
    });
    return rows.map(toMessageRecord);
  }

  async createMessage(input: {
    responseId: number;
    senderId: number | null;
    type: ChatMessageType;
    body: string;
    quickAction: string | null;
    deliveredAt: Date;
  }): Promise<ChatMessageRecord> {
    const row = await ChatMessage.create({
      responseId: input.responseId,
      senderId: input.senderId,
      type: input.type,
      body: input.body,
      quickAction: input.quickAction,
      deliveredAt: input.deliveredAt,
      readAt: null,
    });
    return toMessageRecord(row);
  }
}
