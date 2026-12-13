import { Router } from 'express';
import { sendOk } from '../common/http.js';

export interface V1RouterOptions {
  authRouter?: Router;
  donorRouter?: Router;
  donationRouter?: Router;
  requestRouter?: Router;
  chatRouter?: Router;
  bloodBankRouter?: Router;
  organizationRouter?: Router;
  campRouter?: Router;
  documentRouter?: Router;
  moderationRouter?: Router;
  adminRouter?: Router;
}

export function createV1Router(options: V1RouterOptions = {}): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    sendOk(res, {
      service: 'bloodsheba-api',
      version: 'v1',
    });
  });

  if (options.authRouter) router.use('/auth', options.authRouter);
  if (options.donorRouter) router.use('/donors', options.donorRouter);
  if (options.donationRouter) router.use('/donations', options.donationRouter);
  if (options.requestRouter) router.use('/requests', options.requestRouter);
  if (options.chatRouter) router.use('/chat', options.chatRouter);
  if (options.bloodBankRouter) router.use('/blood-banks', options.bloodBankRouter);
  if (options.organizationRouter) router.use('/organizations', options.organizationRouter);
  if (options.campRouter) router.use('/camps', options.campRouter);
  if (options.documentRouter) router.use('/documents', options.documentRouter);
  if (options.moderationRouter) router.use('/moderation', options.moderationRouter);
  if (options.adminRouter) router.use('/admin', options.adminRouter);

  return router;
}
