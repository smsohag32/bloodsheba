import type { Server as HttpServer } from 'node:http';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { logger } from '../../common/logger.js';
import type { TokenService } from '../auth/token.service.js';
import type { RequestRealtimeEmitter } from '../requests/request.service.js';
import { sendMessageSchema } from './chat.schema.js';
import type { ChatRealtimeEmitter, ChatService, MaskedChatMessage } from './chat.service.js';

interface SocketAuthData {
  userId: number;
  uuid: string;
  role: string;
}

export interface RealtimeHub extends RequestRealtimeEmitter, ChatRealtimeEmitter {
  readonly io: SocketIOServer;
  close(): Promise<void>;
}

export function createRealtimeHub(
  httpServer: HttpServer,
  options: {
    corsOrigins: string[];
    tokenService: TokenService;
    chatService: ChatService;
    redisPubClient?: Redis;
    redisSubClient?: Redis;
  },
): RealtimeHub {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: options.corsOrigins,
      credentials: true,
    },
  });

  if (options.redisPubClient && options.redisSubClient) {
    io.adapter(createAdapter(options.redisPubClient, options.redisSubClient));
    logger.info('Socket.io Redis adapter enabled');
  }

  io.use((socket, next) => {
    const authToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : typeof socket.handshake.headers.authorization === 'string'
          ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : '';

    if (!authToken) {
      next(new Error('Authentication required'));
      return;
    }

    try {
      const claims = options.tokenService.verifyAccessToken(authToken);
      (socket.data as { auth: SocketAuthData }).auth = {
        userId: claims.uid,
        uuid: claims.sub,
        role: claims.role,
      };
      next();
    } catch {
      next(new Error('Invalid or expired access token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const auth = (socket.data as { auth: SocketAuthData }).auth;

    socket.on('request:join', (requestUuid: unknown) => {
      if (typeof requestUuid === 'string' && requestUuid.length >= 8) {
        void socket.join(`request:${requestUuid}`);
      }
    });

    socket.on(
      'chat:join',
      async (responseId: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const parsedId = Number(responseId);
        if (!Number.isInteger(parsedId) || parsedId <= 0) {
          ack?.({ ok: false, error: 'Invalid response id' });
          return;
        }
        try {
          await options.chatService.assertParticipant(parsedId, auth.userId);
          await socket.join(`response:${parsedId}`);
          ack?.({ ok: true });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'Forbidden' });
        }
      },
    );

    socket.on(
      'chat:send',
      async (
        payload: { responseId?: unknown; type?: unknown; body?: unknown; quickAction?: unknown },
        ack?: (res: { ok: boolean; message?: MaskedChatMessage; error?: string }) => void,
      ) => {
        const parsedId = Number(payload?.responseId);
        const parsedBody = sendMessageSchema.safeParse(payload);
        if (!Number.isInteger(parsedId) || parsedId <= 0 || !parsedBody.success) {
          ack?.({ ok: false, error: 'Invalid chat message payload' });
          return;
        }
        try {
          const message = await options.chatService.sendMessage(
            parsedId,
            auth.userId,
            parsedBody.data,
          );
          ack?.({ ok: true, message });
        } catch (err) {
          ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to send' });
        }
      },
    );
  });

  return {
    io,
    emitRequestUpdated(requestUuid: string, payload: Record<string, unknown>) {
      io.to(`request:${requestUuid}`).emit('request:updated', {
        requestUuid,
        ...payload,
      });
    },
    emitChatMessage(responseId: number, message: MaskedChatMessage) {
      io.to(`response:${responseId}`).emit('chat:message', message);
    },
    async close() {
      await io.close();
    },
  };
}
