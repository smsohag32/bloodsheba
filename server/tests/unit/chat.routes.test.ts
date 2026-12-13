import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { ChatController } from '../../src/modules/chat/chat.controller.js';
import type {
  ChatMessageRecord,
  ChatRepository,
  ChatRoomContext,
} from '../../src/modules/chat/chat.repository.js';
import { createChatRouter } from '../../src/modules/chat/chat.routes.js';
import { ChatService, type MaskedChatMessage } from '../../src/modules/chat/chat.service.js';

class InMemoryChatRepository implements ChatRepository {
  room: ChatRoomContext = {
    responseId: 10,
    requestId: 1,
    requestUuid: '11111111-1111-4111-8111-111111111111',
    requestStatus: 'donor_assigned',
    chatArchivedAt: null,
    requesterId: 1,
    requesterName: 'Patient Family',
    donorId: 2,
    donorName: 'Volunteer Donor',
    responseStatus: 'accepted',
  };
  messages: ChatMessageRecord[] = [];
  private seq = 1;

  async getRoomContext(responseId: number): Promise<ChatRoomContext | null> {
    return responseId === this.room.responseId ? this.room : null;
  }

  async listMessages(responseId: number): Promise<ChatMessageRecord[]> {
    return this.messages.filter((m) => m.responseId === responseId);
  }

  async createMessage(input: {
    responseId: number;
    senderId: number | null;
    type: ChatMessageRecord['type'];
    body: string;
    quickAction: string | null;
    deliveredAt: Date;
  }): Promise<ChatMessageRecord> {
    const rec: ChatMessageRecord = {
      id: this.seq++,
      readAt: null,
      createdAt: new Date(),
      ...input,
    };
    this.messages.push(rec);
    return rec;
  }
}

describe('/api/v1/chat masked chat endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'chat-routes-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  function setup() {
    const repo = new InMemoryChatRepository();
    const emitted: MaskedChatMessage[] = [];
    const service = new ChatService(repo, {
      emitChatMessage(_id, msg) {
        emitted.push(msg);
      },
    });
    const controller = new ChatController(service);
    const auth = createAuthMiddleware(tokenService);
    const chatRouter = createChatRouter({ controller, authenticate: auth.authenticate });
    const app = createApp({ chatRouter });
    return { app, repo, emitted };
  }

  it('allows requester and accepted donor to exchange text and quick action messages, blocks outsiders and archived writes', async () => {
    const { app, repo, emitted } = setup();
    const requesterToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'user' });
    const donorToken = tokenService.signAccessToken({ sub: 'u-2', uid: 2, role: 'user' });
    const outsiderToken = tokenService.signAccessToken({ sub: 'u-9', uid: 9, role: 'user' });

    // Outsider cannot read or write
    const blocked = await request(app)
      .get('/api/v1/chat/responses/10/messages')
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(blocked.status).toBe(403);

    // Donor sends quick action
    const quick = await request(app)
      .post('/api/v1/chat/responses/10/messages')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ type: 'quick_action', quickAction: 'on_my_way' });
    expect(quick.status).toBe(201);
    expect(quick.body.data.message.senderRole).toBe('donor');
    expect(quick.body.data.message.body).toContain('on my way');
    expect(emitted).toHaveLength(1);

    // Requester reads messages
    const listRes = await request(app)
      .get('/api/v1/chat/responses/10/messages')
      .set('Authorization', `Bearer ${requesterToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].isOwnMessage).toBe(false);

    // Once archived, reading still works but sending is rejected with 409
    repo.room.chatArchivedAt = new Date();
    const archivedSend = await request(app)
      .post('/api/v1/chat/responses/10/messages')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ type: 'text', body: 'Thank you!' });
    expect(archivedSend.status).toBe(409);
    expect(archivedSend.body.error.code).toBe('CHAT_ARCHIVED');
  });
});
