import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '../../common/http.js';
import { validate } from '../../middleware/validate.js';
import type { BloodBankController } from './blood-bank.controller.js';
import {
  addInventorySchema,
  bloodBankIdParamsSchema,
  createBloodBankSchema,
  inventoryUnitParamsSchema,
  issueFefoSchema,
  listBloodBanksQuerySchema,
  transferStockSchema,
  updateInventorySchema,
} from './blood-bank.schema.js';

export interface BloodBankRouterOptions {
  controller: BloodBankController;
  authenticate: RequestHandler;
}

export function createBloodBankRouter(options: BloodBankRouterOptions): Router {
  const router = Router();
  const { controller, authenticate } = options;

  router.get(
    '/',
    validate({ query: listBloodBanksQuerySchema }),
    asyncHandler(controller.list),
  );
  router.get(
    '/:id/availability',
    validate({ params: bloodBankIdParamsSchema }),
    asyncHandler(controller.availability),
  );

  router.post(
    '/',
    authenticate,
    validate({ body: createBloodBankSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    '/:id/inventory',
    authenticate,
    validate({ params: bloodBankIdParamsSchema }),
    asyncHandler(controller.listInventory),
  );
  router.post(
    '/:id/inventory',
    authenticate,
    validate({ params: bloodBankIdParamsSchema, body: addInventorySchema }),
    asyncHandler(controller.addStock),
  );
  router.patch(
    '/:id/inventory/:unitId',
    authenticate,
    validate({ params: inventoryUnitParamsSchema, body: updateInventorySchema }),
    asyncHandler(controller.updateUnit),
  );
  router.post(
    '/:id/inventory/issue-fefo',
    authenticate,
    validate({ params: bloodBankIdParamsSchema, body: issueFefoSchema }),
    asyncHandler(controller.issueFefo),
  );
  router.get(
    '/:id/inventory/alerts',
    authenticate,
    validate({ params: bloodBankIdParamsSchema }),
    asyncHandler(controller.alerts),
  );
  router.post(
    '/:id/inventory/transfer',
    authenticate,
    validate({ params: bloodBankIdParamsSchema, body: transferStockSchema }),
    asyncHandler(controller.transfer),
  );

  return router;
}
