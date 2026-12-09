import { createApp } from './app.js';
import { logger } from './common/logger.js';
import { config } from './config/index.js';
import { sequelize } from './database/connection.js';
import { initModels } from './database/models.js';
import { mountSwaggerDocs } from './docs/openapi.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { SequelizeAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { ConsoleOtpProvider } from './modules/auth/otp.provider.js';
import { OtpService, SequelizeOtpStore } from './modules/auth/otp.service.js';
import { TokenService } from './modules/auth/token.service.js';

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

  const authRouter = createAuthRouter({
    controller: authController,
    authenticate: authMiddleware.authenticate,
    rateLimit: {
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.authMax,
    },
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
    mountDocs: config.http.swaggerEnabled
      ? (instance) => mountSwaggerDocs(instance, config.http.appUrl)
      : undefined,
  });

  const server = app.listen(config.http.port, config.http.host, () => {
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

    server.close(async (err) => {
      if (err) {
        logger.error('Error closing HTTP server', { err });
      }
      try {
        await sequelize.close();
      } catch (dbErr) {
        logger.error('Error closing database connection', { err: dbErr });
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
