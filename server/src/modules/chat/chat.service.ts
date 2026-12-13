import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors.js';
import type { ChatMessageType, ResponseStatus } from '../../shared/domain.js';
import type { ChatMessageRecord, ChatRepository, ChatRoomContext } from './chat.repository.js';
import { QUICK_ACTION_LABELS, type SendMessageInput } from './chat.schema.js';

const CHAT_ELIGIBLE_RESPONSE_STATUSES = new Set<ResponseStatus>([
  'accepted',
  'on_the_way',
  'at_hospital',
  'donated',
]);

export interface ChatRealtimeEmitter {
  emitChatMessage(responseId: number, message: MaskedChatMessage): void;
}

const noopChatEmitter: ChatRealtimeEmitter = {
  emitChatMessage() {},
};

export interface MaskedChatMessage {
  id: number;
  responseId: number;
  senderRole: 'requester' | 'donor' | 'system';
  senderLabel: string;
  isOwnMessage: boolean;
  type: ChatMessageType;
  body: string;
  quickAction: string | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  createdAt: Date;
}

function toMaskedMessage(
  msg: ChatMessageRecord,
  room: ChatRoomContext,
  viewerId: number,
): MaskedChatMessage {
  let senderRole: 'requester' | 'donor' | 'system' = 'system';
  let senderLabel = 'System';

  if (msg.senderId === room.requesterId) {
    senderRole = 'requester';
    senderLabel = room.requesterName;
  } else if (msg.senderId === room.donorId) {
    senderRole = 'donor';
    senderLabel = room.donorName;
  }

  return {
    id: msg.id,
    responseId: msg.responseId,
    senderRole,
    senderLabel,
    isOwnMessage: msg.senderId !== null && msg.senderId === viewerId,
    type: msg.type,
    body: msg.body,
    quickAction: msg.quickAction,
    deliveredAt: msg.deliveredAt,
    readAt: msg.readAt,
    createdAt: msg.createdAt,
  };
}

export class ChatService {
  constructor(
    private readonly repo: ChatRepository,
    private readonly realtime: ChatRealtimeEmitter = noopChatEmitter,
  ) {}

  async assertParticipant(responseId: number, userId: number): Promise<ChatRoomContext> {
    const room = await this.repo.getRoomContext(responseId);
    if (!room) {
      throw new NotFoundError('Chat room not found', 'CHAT_ROOM_NOT_FOUND');
    }

    const isParticipant = userId === room.requesterId || userId === room.donorId;
    if (!isParticipant) {
      throw new ForbiddenError('Only authorized request participants can access this chat');
    }

    if (!CHAT_ELIGIBLE_RESPONSE_STATUSES.has(room.responseStatus)) {
      throw new ForbiddenError('Chat is only available after the donor accepts the request');
    }

    return room;
  }

  async listMessages(
    responseId: number,
    userId: number,
  ): Promise<{ archived: boolean; items: MaskedChatMessage[] }> {
    const room = await this.assertParticipant(responseId, userId);
    const rows = await this.repo.listMessages(responseId);
    return {
      archived: room.chatArchivedAt !== null,
      items: rows.map((row) => toMaskedMessage(row, room, userId)),
    };
  }

  async sendMessage(
    responseId: number,
    userId: number,
    input: SendMessageInput,
  ): Promise<MaskedChatMessage> {
    const room = await this.assertParticipant(responseId, userId);
    if (room.chatArchivedAt !== null) {
      throw new ConflictError('This chat has been archived because the request is closed', 'CHAT_ARCHIVED');
    }

    const body =
      input.type === 'quick_action' && input.quickAction
        ? QUICK_ACTION_LABELS[input.quickAction]
        : input.body!;

    const created = await this.repo.createMessage({
      responseId,
      senderId: userId,
      type: input.type,
      body,
      quickAction: input.quickAction ?? null,
      deliveredAt: new Date(),
    });

    const masked = toMaskedMessage(created, room, userId);
    this.realtime.emitChatMessage(responseId, masked);
    return masked;
  }
}
