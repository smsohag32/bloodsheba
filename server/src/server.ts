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
import { createAuthMiddleware, type OrgMembershipLookup } from './middleware/auth.js';
import { AdminController } from './modules/admin/admin.controller.js';
import { SequelizeAdminRepository } from './modules/admin/admin.repository.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { AdminService } from './modules/admin/admin.service.js';
import { AuditService } from './modules/audit/audit.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { SequelizeAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { ConsoleOtpProvider } from './modules/auth/otp.provider.js';
import { OtpService, SequelizeOtpStore } from './modules/auth/otp.service.js';
import { TokenService } from './modules/auth/token.service.js';
import { BloodBankController } from './modules/blood-banks/blood-bank.controller.js';
import { SequelizeBloodBankRepository } from './modules/blood-banks/blood-bank.repository.js';
import { createBloodBankRouter } from './modules/blood-banks/blood-bank.routes.js';
import { BloodBankService } from './modules/blood-banks/blood-bank.service.js';
import { CampController } from './modules/camps/camp.controller.js';
import { SequelizeCampRepository } from './modules/camps/camp.repository.js';
import { createCampRouter } from './modules/camps/camp.routes.js';
import { CampService } from './modules/camps/camp.service.js';
import { ChatController } from './modules/chat/chat.controller.js';
import { SequelizeChatRepository } from './modules/chat/chat.repository.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { ChatService, type ChatRealtimeEmitter } from './modules/chat/chat.service.js';
import { createRealtimeHub, type RealtimeHub } from './modules/chat/socket.js';
import { DocumentController } from './modules/documents/document.controller.js';
import { createDocumentRouter } from './modules/documents/document.routes.js';
import {
  DocumentService,
  SequelizeDonationLookupStore,
} from './modules/documents/document.service.js';
import { createCooldownWorker } from './modules/donors/cooldown.worker.js';
import { DonationController } from './modules/donors/donation.controller.js';
import { SequelizeDonationRepository } from './modules/donors/donation.repository.js';
import { createDonationRouter } from './modules/donors/donation.routes.js';
import { DonationService } from './modules/donors/donation.service.js';
import { DonorController } from './modules/donors/donor.controller.js';
import { SequelizeDonorRepository } from './modules/donors/donor.repository.js';
import { createDonorRouter } from './modules/donors/donor.routes.js';
import { DonorService } from './modules/donors/donor.service.js';
import { ModerationController } from './modules/moderation/moderation.controller.js';
import { SequelizeModerationRepository } from './modules/moderation/moderation.repository.js';
import { createModerationRouter } from './modules/moderation/moderation.routes.js';
import { ModerationService } from './modules/moderation/moderation.service.js';
import { OrganizationMember } from './modules/organizations/organization-member.model.js';
import { OrganizationController } from './modules/organizations/organization.controller.js';
import { SequelizeOrganizationRepository } from './modules/organizations/organization.repository.js';
import { createOrganizationRouter } from './modules/organizations/organization.routes.js';
import { OrganizationService } from './modules/organizations/organization.service.js';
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

  const auditService = new AuditService();
  const lookupOrgRole: OrgMembershipLookup = async (userId, organizationId) => {
    const membership = await OrganizationMember.findOne({
      where: { userId, organizationId, status: 'active' },
      attributes: ['role'],
    });
    return membership ? membership.role : null;
  };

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
  const authMiddleware = createAuthMiddleware(tokenService, lookupOrgRole);
  const authController = new AuthController(authService, {
    name: config.auth.refreshCookieName,
    secure: config.auth.cookieSecure,
    domain: config.auth.cookieDomain,
  });

  const donorRepo = new SequelizeDonorRepository();
  const donationRepo = new SequelizeDonationRepository();
  const requestRepo = new SequelizeRequestRepository();
  const chatRepo = new SequelizeChatRepository();
  const bloodBankRepo = new SequelizeBloodBankRepository();
  const organizationRepo = new SequelizeOrganizationRepository();
  const campRepo = new SequelizeCampRepository();
  const moderationRepo = new SequelizeModerationRepository();
  const adminRepo = new SequelizeAdminRepository();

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
  const bloodBankService = new BloodBankService(bloodBankRepo, lookupOrgRole, auditService);
  const organizationService = new OrganizationService(organizationRepo, auditService);
  const campService = new CampService(campRepo, lookupOrgRole);
  const documentService = new DocumentService(
    donorRepo,
    new SequelizeDonationLookupStore(),
    config.http.appUrl,
  );
  const moderationService = new ModerationService(moderationRepo, auditService);
  const adminService = new AdminService(adminRepo);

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
  const bloodBankRouter = createBloodBankRouter({
    controller: new BloodBankController(bloodBankService),
    authenticate: authMiddleware.authenticate,
  });
  const organizationRouter = createOrganizationRouter({
    controller: new OrganizationController(organizationService),
    authenticate: authMiddleware.authenticate,
    requireOrgPermission: authMiddleware.requireOrgPermission,
  });
  const campRouter = createCampRouter({
    controller: new CampController(campService),
    authenticate: authMiddleware.authenticate,
  });
  const documentRouter = createDocumentRouter({
    controller: new DocumentController(documentService),
    authenticate: authMiddleware.authenticate,
  });
  const moderationRouter = createModerationRouter({
    controller: new ModerationController(moderationService),
    authenticate: authMiddleware.authenticate,
    requirePermission: authMiddleware.requirePermission,
  });
  const adminRouter = createAdminRouter({
    controller: new AdminController(adminService),
    authenticate: authMiddleware.authenticate,
    requirePermission: authMiddleware.requirePermission,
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
    bloodBankRouter,
    organizationRouter,
    campRouter,
    documentRouter,
    moderationRouter,
    adminRouter,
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
