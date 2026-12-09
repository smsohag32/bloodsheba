import { createApp } from './app.js';
import { logger } from './common/logger.js';
import { config } from './config/index.js';
import { sequelize } from './database/connection.js';
import { initModels } from './database/models.js';

async function bootstrap(): Promise<void> {
  initModels(sequelize);
  await sequelize.authenticate();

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
