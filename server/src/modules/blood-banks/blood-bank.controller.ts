import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type {
  AddInventoryInput,
  CreateBloodBankInput,
  IssueFefoInput,
  ListBloodBanksQuery,
  TransferStockInput,
  UpdateInventoryInput,
} from './blood-bank.schema.js';
import type { ActorContext, BloodBankService } from './blood-bank.service.js';

function actorFrom(req: Request): ActorContext {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role,
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.requestId,
  };
}

export class BloodBankController {
  constructor(private readonly service: BloodBankService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.listFacilities(req.query as unknown as ListBloodBanksQuery);
    sendOk(res, result);
  };

  availability = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getPublicAvailability(Number(req.params.id));
    sendOk(res, result);
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const facility = await this.service.createFacility(
      actorFrom(req),
      req.body as CreateBloodBankInput,
    );
    sendCreated(res, { bloodBank: facility });
  };

  listInventory = async (req: Request, res: Response): Promise<void> => {
    const items = await this.service.listInventory(actorFrom(req), Number(req.params.id));
    sendOk(res, { items });
  };

  addStock = async (req: Request, res: Response): Promise<void> => {
    const unit = await this.service.addStock(
      actorFrom(req),
      Number(req.params.id),
      req.body as AddInventoryInput,
    );
    sendCreated(res, { unit });
  };

  updateUnit = async (req: Request, res: Response): Promise<void> => {
    const unit = await this.service.updateStockUnit(
      actorFrom(req),
      Number(req.params.id),
      Number(req.params.unitId),
      req.body as UpdateInventoryInput,
    );
    sendOk(res, { unit });
  };

  issueFefo = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.issueFefo(
      actorFrom(req),
      Number(req.params.id),
      req.body as IssueFefoInput,
    );
    sendOk(res, result);
  };

  alerts = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getAlerts(actorFrom(req), Number(req.params.id));
    sendOk(res, result);
  };

  transfer = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.transferStock(
      actorFrom(req),
      Number(req.params.id),
      req.body as TransferStockInput,
    );
    sendOk(res, result);
  };
}
