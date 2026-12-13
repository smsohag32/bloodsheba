import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { PlatformPermission } from '../auth/permissions.js';
import type { ModerationController } from './moderation.controller.js';
import {
  createReportSchema,
  listReportsQuerySchema,
  reportIdParamsSchema,
  resolveReportSchema,
  suspendUserSchema,
  userIdParamsSchema,
} from './moderation.schema.js';

export interface ModerationRouterOptions {
  controller: ModerationController;
  authenticate: RequestHandler;
  requirePermission: (...permissions: PlatformPermission[]) => RequestHandler;
}

export function createModerationRouter(options: ModerationRouterOptions): Router {
  const router = Router();
  const { controller, authenticate, requirePermission } = options;

  router.post(
    '/reports',
    authenticate,
    validate({ body: createReportSchema }),
    asyncHandler(controller.createReport),
  );
  router.get(
    '/reports',
    authenticate,
    requirePermission('moderation:review_reports'),
    validate({ query: listReportsQuerySchema }),
    asyncHandler(controller.listReports),
  );
  router.patch(
    '/reports/:id',
    authenticate,
    requirePermission('moderation:review_reports'),
    validate({ params: reportIdParamsSchema, body: resolveReportSchema }),
    asyncHandler(controller.updateReport),
  );
  router.post(
    '/users/:userId/verify-id',
    authenticate,
    requirePermission('moderation:verify_users'),
    validate({ params: userIdParamsSchema }),
    asyncHandler(controller.verifyUser),
  );
  router.post(
    '/users/:userId/suspend',
    authenticate,
    requirePermission('moderation:suspend_users'),
    validate({ params: userIdParamsSchema, body: suspendUserSchema }),
    asyncHandler(controller.suspendUser),
  );

  return router;
}
