import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { DonorController } from './donor.controller.js';
import {
  compatibilityQuerySchema,
  donorSearchQuerySchema,
  updateAvailabilitySchema,
  upsertDonorProfileSchema,
} from './donor.schema.js';

export interface DonorRouterOptions {
  controller: DonorController;
  authenticate: RequestHandler;
}

export function createDonorRouter(options: DonorRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  router.get(
    '/search',
    validate({ query: donorSearchQuerySchema }),
    asyncHandler(controller.search),
  );
  router.get(
    '/compatibility',
    validate({ query: compatibilityQuerySchema }),
    asyncHandler(controller.compatibility),
  );

  router.get('/me', authenticate, asyncHandler(controller.getMe));
  router.put(
    '/me',
    authenticate,
    validate({ body: upsertDonorProfileSchema }),
    asyncHandler(controller.upsertMe),
  );
  router.patch(
    '/me/availability',
    authenticate,
    validate({ body: updateAvailabilitySchema }),
    asyncHandler(controller.updateAvailability),
  );

  return router;
}
