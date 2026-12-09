import { Router } from 'express';
import { sendOk } from '../common/http.js';

export interface V1RouterOptions {
  authRouter?: Router;
  donorRouter?: Router;
  donationRouter?: Router;
  requestRouter?: Router;
  chatRouter?: Router;
}

export function createV1Router(options: V1RouterOptions = {}): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    sendOk(res, {
      service: 'bloodsheba-api',
      version: 'v1',
    });
  });

  if (options.authRouter) {
    router.use('/auth', options.authRouter);
  }
  if (options.donorRouter) {
    router.use('/donors', options.donorRouter);
  }
  if (options.donationRouter) {
    router.use('/donations', options.donationRouter);
  }
  if (options.requestRouter) {
    router.use('/requests', options.requestRouter);
  }
  if (options.chatRouter) {
    router.use('/chat', options.chatRouter);
  }

  return router;
}
