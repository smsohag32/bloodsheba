import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { RequestController } from './request.controller.js';
import {
  cancelRequestSchema,
  createBloodRequestSchema,
  listRequestsQuerySchema,
  requestUuidParamsSchema,
  respondToRequestSchema,
  responseParamsSchema,
  updateResponseStatusSchema,
} from './request.schema.js';

export interface RequestRouterOptions {
  controller: RequestController;
  authenticate: RequestHandler;
  optionalAuth: RequestHandler;
}

export function createRequestRouter(options: RequestRouterOptions): Router {
  const router = Router();
  const { controller, authenticate, optionalAuth } = options;

  router.get(
    '/',
    optionalAuth,
    validate({ query: listRequestsQuerySchema }),
    asyncHandler(controller.list),
  );
  router.post(
    '/',
    authenticate,
    validate({ body: createBloodRequestSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    '/:uuid',
    optionalAuth,
    validate({ params: requestUuidParamsSchema }),
    asyncHandler(controller.getByUuid),
  );
  router.post(
    '/:uuid/respond',
    authenticate,
    validate({ params: requestUuidParamsSchema, body: respondToRequestSchema }),
    asyncHandler(controller.respond),
  );
  router.patch(
    '/:uuid/responses/:responseId',
    authenticate,
    validate({ params: responseParamsSchema, body: updateResponseStatusSchema }),
    asyncHandler(controller.updateResponse),
  );
  router.post(
    '/:uuid/cancel',
    authenticate,
    validate({ params: requestUuidParamsSchema, body: cancelRequestSchema }),
    asyncHandler(controller.cancel),
  );

  return router;
}
