import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { OrgPermission } from '../auth/permissions.js';
import type { OrganizationController } from './organization.controller.js';
import {
  addMemberSchema,
  createOrganizationSchema,
  importDonorsCsvSchema,
  orgIdParamsSchema,
  orgMemberParamsSchema,
  orgSlugParamsSchema,
} from './organization.schema.js';

export interface OrganizationRouterOptions {
  controller: OrganizationController;
  authenticate: RequestHandler;
  requireOrgPermission: (permission: OrgPermission) => RequestHandler;
}

export function createOrganizationRouter(options: OrganizationRouterOptions): Router {
  const router = Router();
  const { controller, authenticate, requireOrgPermission } = options;

  router.get('/', asyncHandler(controller.list));
  router.post(
    '/',
    authenticate,
    validate({ body: createOrganizationSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    '/:slug',
    validate({ params: orgSlugParamsSchema }),
    asyncHandler(controller.getBySlug),
  );

  router.get(
    '/:organizationId/members',
    authenticate,
    validate({ params: orgIdParamsSchema }),
    requireOrgPermission('org:view'),
    asyncHandler(controller.listMembers),
  );
  router.post(
    '/:organizationId/members',
    authenticate,
    validate({ params: orgIdParamsSchema, body: addMemberSchema }),
    requireOrgPermission('org:manage_members'),
    asyncHandler(controller.addMember),
  );
  router.post(
    '/:organizationId/members/:userId/endorse',
    authenticate,
    validate({ params: orgMemberParamsSchema }),
    requireOrgPermission('org:manage_members'),
    asyncHandler(controller.endorseMember),
  );
  router.post(
    '/:organizationId/donors/import',
    authenticate,
    validate({ params: orgIdParamsSchema, body: importDonorsCsvSchema }),
    requireOrgPermission('org:import_donors'),
    asyncHandler(controller.importCsv),
  );

  return router;
}
