import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import type { AuthController } from './auth.controller.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  requestOtpSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from './auth.schema.js';

export interface AuthRouterOptions {
  controller: AuthController;
  authenticate: RequestHandler;
  rateLimit?: {
    windowMs: number;
    max: number;
  };
}

export function createAuthRouter(options: AuthRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  const sensitiveLimit: RequestHandler[] = options.rateLimit
    ? [
        createRateLimiter({
          windowMs: options.rateLimit.windowMs,
          max: options.rateLimit.max,
          message: 'Too many authentication attempts. Please try again later.',
        }),
      ]
    : [];

  router.post(
    '/register',
    ...sensitiveLimit,
    validate({ body: registerSchema }),
    asyncHandler(controller.register),
  );
  router.post(
    '/login',
    ...sensitiveLimit,
    validate({ body: loginSchema }),
    asyncHandler(controller.login),
  );
  router.post('/refresh', asyncHandler(controller.refresh));
  router.post('/logout', asyncHandler(controller.logout));
  router.post('/logout-all', authenticate, asyncHandler(controller.logoutAll));

  router.get('/me', authenticate, asyncHandler(controller.me));
  router.post(
    '/change-password',
    authenticate,
    validate({ body: changePasswordSchema }),
    asyncHandler(controller.changePassword),
  );

  router.post(
    '/otp/request',
    ...sensitiveLimit,
    validate({ body: requestOtpSchema }),
    asyncHandler(controller.requestOtp),
  );
  router.post(
    '/otp/verify',
    ...sensitiveLimit,
    validate({ body: verifyOtpSchema }),
    asyncHandler(controller.verifyOtp),
  );
  router.post(
    '/password/reset',
    ...sensitiveLimit,
    validate({ body: resetPasswordSchema }),
    asyncHandler(controller.resetPassword),
  );

  return router;
}
