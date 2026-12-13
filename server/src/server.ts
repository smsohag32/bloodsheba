import http from 'node:http';
import type { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { createApp } from './app.js';
import { logger } from './common/logger.js';
import { config } from './config/index.js';
import { sequelize } from './database/connection.js';
import { initModels } from './database/models.js';
import { mountSwaggerDocs } from './docs/openapi.js';
import { QueueRegistry } from './infrastructure/queues.js';
import { createRedisConnection } from './infrastructure/redis.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { SequelizeAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { ConsoleOtpProvider } from './modules/auth/otp.provider.js';
import { OtpService, SequelizeOtpStore } from './modules/auth/otp.service.js';
import { TokenService } from './modules/auth/token.service.js';
import { ChatController } from './modules/chat/chat.controller.js';
import { SequelizeChatRepository } from './modules/chat/chat.repository.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { ChatService, type ChatRealtimeEmitter } from './modules/chat/chat.service.js';
import { createRealtimeHub, type RealtimeHub } from './modules/chat/socket.js';
import { createCooldownWorker } from './modules/donors/cooldown.worker.js';
import { DonationController } from './modules/donors/donation.controller.js';
import { SequelizeDonationRepository } from './modules/donors/donation.repository.js';
import { createDonationRouter } from './modules/donors/donation.routes.js';
import { DonationService } from './modules/donors/donation.service.js';
import { DonorController } from './modules/donors/donor.controller.js';
import { SequelizeDonorRepository } from './modules/donors/donor.repository.js';
import { createDonorRouter } from './modules/donors/donor.routes.js';
import { DonorService } from './modules/donors/donor.service.js';
import { EscalationProcessor } from './modules/requests/escalation.policy.js';
import {
  createEscalationWorker,
  SequelizeNotificationSink,
} from './modules/requests/escalation.worker.js';
import { RequestController } from './modules/requests/request.controller.js';
import { SequelizeRequestRepository } from './modules/requests/request.repository.js';
import { createRequestRouter } from './modules/requests/request.routes.js';
import { RequestService, type RequestRealtimeEmitter } from './modules/requests/request.service.js';

async function bootstrap(): Promise<void> {
  initModels(sequelize);
  await sequelize.authenticate();

  const tokenService = new TokenService({
    accessSecret: config.auth.accessSecret,
    accessTtlSeconds: config.auth.accessTtlSeconds,
    refreshTtlDays: config.auth.refreshTtlDays,
  });

  const otpService = new OtpService(new SequelizeOtpStore(), new ConsoleOtpProvider(), {
    secret: config.auth.refreshSecret,
    ttlSeconds: config.otp.ttlSeconds,
    maxAttempts: config.otp.maxAttempts,
    resendCooldownSeconds: config.otp.resendCooldownSeconds,
  });

  const authService = new AuthService(
    new SequelizeAuthRepository(sequelize),
    tokenService,
    otpService,
    config.auth.bcryptRounds,
  );
  const authMiddleware = createAuthMiddleware(tokenService);
  const authController = new AuthController(authService, {
    name: config.auth.refreshCookieName,
    secure: config.auth.cookieSecure,
    domain: config.auth.cookieDomain,
  });

  const donorRepo = new SequelizeDonorRepository();
  const donationRepo = new SequelizeDonationRepository();
  const requestRepo = new SequelizeRequestRepository();
  const chatRepo = new SequelizeChatRepository();

  // Optional Redis-backed queues and Socket.io scaling when REDIS_URL is configured.
  const redisClients: Redis[] = [];
  const workers: Worker[] = [];
  let queues: QueueRegistry | undefined;

  if (config.redis.url) {
    const queueConnection = createRedisConnection(config.redis.url, 'bullmq');
    redisClients.push(queueConnection);
    queues = new QueueRegistry(queueConnection, config.escalation);

    const escalationProcessor = new EscalationProcessor(
      requestRepo,
      donorRepo,
      new SequelizeNotificationSink(),
      config.escalation,
    );
    workers.push(createEscalationWorker(queueConnection, escalationProcessor, queues));
    workers.push(createCooldownWorker(queueConnection, donorRepo, queues));
  } else {
    logger.warn('REDIS_URL is not configured; BullMQ workers and Redis Socket.io adapter are disabled');
  }

  let realtimeHub: RealtimeHub | undefined;
  const requestEmitter: RequestRealtimeEmitter = {
    emitRequestUpdated(uuid, payload) {
      realtimeHub?.emitRequestUpdated(uuid, payload);
    },
  };
  const chatEmitter: ChatRealtimeEmitter = {
    emitChatMessage(responseId, message) {
      realtimeHub?.emitChatMessage(responseId, message);
    },
  };

  const donorService = new DonorService(donorRepo);
  const donationService = new DonationService(
    donationRepo,
    donorRepo,
    config.donationCooldownDays,
    queues,
  );
  const requestService = new RequestService(requestRepo, queues, requestEmitter);
  const chatService = new ChatService(chatRepo, chatEmitter);

  const authRouter = createAuthRouter({
    controller: authController,
    authenticate: authMiddleware.authenticate,
    rateLimit: {
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.authMax,
    },
  });
  const donorRouter = createDonorRouter({
    controller: new DonorController(donorService),
    authenticate: authMiddleware.authenticate,
  });
  const donationRouter = createDonationRouter({
    controller: new DonationController(donationService),
    authenticate: authMiddleware.authenticate,
    requireVerifier: authMiddleware.requirePermission('moderation:verify_users'),
  });
  const requestRouter = createRequestRouter({
    controller: new RequestController(requestService),
    authenticate: authMiddleware.authenticate,
    optionalAuth: authMiddleware.optionalAuth,
  });
  const chatRouter = createChatRouter({
    controller: new ChatController(chatService),
    authenticate: authMiddleware.authenticate,
  });

  const app = createApp({
    corsOrigins: config.http.corsOrigins,
    trustProxy: config.http.trustProxy,
    rateLimit: {
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
    },
    checkDatabase: async () => {
      await sequelize.authenticate();
      return true;
    },
    authRouter,
    donorRouter,
    donationRouter,
    requestRouter,
    chatRouter,
    mountDocs: config.http.swaggerEnabled
      ? (instance) => mountSwaggerDocs(instance, config.http.appUrl)
      : undefined,
  });

  const httpServer = http.createServer(app);

  let pubClient: Redis | undefined;
  let subClient: Redis | undefined;
  if (config.redis.url) {
    pubClient = createRedisConnection(config.redis.url, 'socketio-pub');
    subClient = createRedisConnection(config.redis.url, 'socketio-sub');
    redisClients.push(pubClient, subClient);
  }

  realtimeHub = createRealtimeHub(httpServer, {
    corsOrigins: config.http.corsOrigins,
    tokenService,
    chatService,
    redisPubClient: pubClient,
    redisSubClient: subClient,
  });

  httpServer.listen(config.http.port, config.http.host, () => {
    logger.info('BloodSheba API server listening', {
      host: config.http.host,
      port: config.http.port,
      env: config.env,
    });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Shutdown signal received, closing server', { signal });

    httpServer.close(async (err) => {
      if (err) {
        logger.error('Error closing HTTP server', { err });
      }
      try {
        await realtimeHub?.close();
        await Promise.all(workers.map((w) => w.close()));
        await queues?.close();
        await Promise.all(redisClients.map((client) => client.quit().catch(() => undefined)));
        await sequelize.close();
      } catch (closeErr) {
        logger.error('Error during graceful shutdown', { err: closeErr });
      }
      process.exit(err ? 1 : 0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap().catch((err) => {
  logger.error('Failed to start server', { err });
  process.exit(1);
});
