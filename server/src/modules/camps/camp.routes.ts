import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { CampController } from './camp.controller.js';
import {
  campCheckinSchema,
  campUuidParamsSchema,
  createCampSchema,
  updateCampStatusSchema,
} from './camp.schema.js';

export interface CampRouterOptions {
  controller: CampController;
  authenticate: RequestHandler;
}

export function createCampRouter(options: CampRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  router.get('/', asyncHandler(controller.list));
  router.post(
    '/',
    authenticate,
    validate({ body: createCampSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    '/:uuid',
    validate({ params: campUuidParamsSchema }),
    asyncHandler(controller.getByUuid),
  );
  router.patch(
    '/:uuid/status',
    authenticate,
    validate({ params: campUuidParamsSchema, body: updateCampStatusSchema }),
    asyncHandler(controller.updateStatus),
  );
  router.post(
    '/:uuid/register',
    authenticate,
    validate({ params: campUuidParamsSchema }),
    asyncHandler(controller.register),
  );
  router.post(
    '/:uuid/checkin',
    authenticate,
    validate({ params: campUuidParamsSchema, body: campCheckinSchema }),
    asyncHandler(controller.checkin),
  );
  router.get(
    '/:uuid/attendance',
    authenticate,
    validate({ params: campUuidParamsSchema }),
    asyncHandler(controller.attendance),
  );

  return router;
}
