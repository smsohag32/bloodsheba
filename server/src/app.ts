import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { logger } from './common/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { createHealthRouter, type ReadinessCheck } from './routes/health.routes.js';
import { createV1Router } from './routes/v1.routes.js';

export interface CreateAppOptions {
  corsOrigins?: string[];
  trustProxy?: boolean;
  rateLimit?: {
    windowMs: number;
    max: number;
  };
  checkDatabase?: ReadinessCheck;
  authRouter?: Router;
  donorRouter?: Router;
  donationRouter?: Router;
  requestRouter?: Router;
  chatRouter?: Router;
  bloodBankRouter?: Router;
  organizationRouter?: Router;
  campRouter?: Router;
  documentRouter?: Router;
  moderationRouter?: Router;
  adminRouter?: Router;
  mountDocs?: (app: Express) => void;
  enableHttpLogging?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  if (options.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);
  app.use(helmet());

  const allowedOrigins = options.corsOrigins ?? ['http://localhost:5173'];
  const isDev = process.env.NODE_ENV !== 'production';
  const devLocalhostOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server, curl, configured origins, and any localhost port in development.
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (isDev && devLocalhostOrigin.test(origin))
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  if (options.enableHttpLogging !== false && process.env.NODE_ENV !== 'test') {
    app.use(
      morgan('combined', {
        stream: {
          write: (message) => {
            logger.http(message.trim());
          },
        },
      }),
    );
  }

  const checkDatabase = options.checkDatabase ?? (async () => true);
  app.use('/health', createHealthRouter(checkDatabase));

  if (options.mountDocs) {
    options.mountDocs(app);
  }

  if (options.rateLimit) {
    app.use('/api', createRateLimiter(options.rateLimit));
  }

  app.use(
    '/api/v1',
    createV1Router({
      authRouter: options.authRouter,
      donorRouter: options.donorRouter,
      donationRouter: options.donationRouter,
      requestRouter: options.requestRouter,
      chatRouter: options.chatRouter,
      bloodBankRouter: options.bloodBankRouter,
      organizationRouter: options.organizationRouter,
      campRouter: options.campRouter,
      documentRouter: options.documentRouter,
      moderationRouter: options.moderationRouter,
      adminRouter: options.adminRouter,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
