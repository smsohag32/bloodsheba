import { Router } from 'express';
import { sendOk } from '../common/http.js';

export interface V1RouterOptions {
  authRouter?: Router;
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

  return router;
}
