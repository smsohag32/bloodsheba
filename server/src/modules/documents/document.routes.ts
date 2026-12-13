import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { DocumentController } from './document.controller.js';

const certificateParamsSchema = z.object({
  donationUuid: z.string().uuid(),
});

export interface DocumentRouterOptions {
  controller: DocumentController;
  authenticate: RequestHandler;
}

export function createDocumentRouter(options: DocumentRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  router.get('/donor-card/me', authenticate, asyncHandler(controller.donorCard));
  router.get(
    '/certificates/:donationUuid.pdf',
    authenticate,
    validate({ params: certificateParamsSchema }),
    asyncHandler(controller.certificatePdf),
  );

  return router;
}
