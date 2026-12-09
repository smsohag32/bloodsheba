import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { DonationController } from './donation.controller.js';
import {
  donationIdParamsSchema,
  logDonationSchema,
  verifyDonationSchema,
} from './donation.schema.js';

export interface DonationRouterOptions {
  controller: DonationController;
  authenticate: RequestHandler;
  requireVerifier: RequestHandler;
}

export function createDonationRouter(options: DonationRouterOptions): Router {
  const router = Router();
  const { controller, authenticate, requireVerifier } = options;

  router.get('/me', authenticate, asyncHandler(controller.listMine));
  router.post(
    '/',
    authenticate,
    validate({ body: logDonationSchema }),
    asyncHandler(controller.log),
  );
  router.post(
    '/:id/verify',
    authenticate,
    requireVerifier,
    validate({ params: donationIdParamsSchema, body: verifyDonationSchema }),
    asyncHandler(controller.verify),
  );

  return router;
}
