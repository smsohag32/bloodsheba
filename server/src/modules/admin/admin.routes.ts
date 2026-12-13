import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { PlatformPermission } from '../auth/permissions.js';
import type { AdminController } from './admin.controller.js';

const auditLogsQuerySchema = z.object({
  action: z.string().trim().max(80).optional(),
  entityType: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export interface AdminRouterOptions {
  controller: AdminController;
  authenticate: RequestHandler;
  requirePermission: (...permissions: PlatformPermission[]) => RequestHandler;
}

export function createAdminRouter(options: AdminRouterOptions): Router {
  const router = Router();
  const { controller, authenticate, requirePermission } = options;

  router.get(
    '/analytics',
    authenticate,
    requirePermission('admin:view_analytics'),
    asyncHandler(controller.analytics),
  );
  router.get(
    '/audit-logs',
    authenticate,
    requirePermission('admin:view_audit_logs'),
    validate({ query: auditLogsQuerySchema }),
    asyncHandler(controller.auditLogs),
  );

  return router;
}
