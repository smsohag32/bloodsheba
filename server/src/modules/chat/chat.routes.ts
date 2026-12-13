import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { ChatController } from './chat.controller.js';
import { chatRoomParamsSchema, sendMessageSchema } from './chat.schema.js';

export interface ChatRouterOptions {
  controller: ChatController;
  authenticate: RequestHandler;
}

export function createChatRouter(options: ChatRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  router.get(
    '/responses/:responseId/messages',
    authenticate,
    validate({ params: chatRoomParamsSchema }),
    asyncHandler(controller.list),
  );
  router.post(
    '/responses/:responseId/messages',
    authenticate,
    validate({ params: chatRoomParamsSchema, body: sendMessageSchema }),
    asyncHandler(controller.send),
  );

  return router;
}
