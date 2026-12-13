import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import type { CampCheckinInput, CreateCampInput, UpdateCampStatusInput } from './camp.schema.js';
import type { CampService } from './camp.service.js';

function actorFrom(req: Request): ActorContext {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role,
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.requestId,
  };
}

export class CampController {
  constructor(private readonly service: CampService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const districtId = req.query.districtId ? Number(req.query.districtId) : undefined;
    const items = await this.service.listPublic(
      districtId && Number.isInteger(districtId) ? districtId : undefined,
    );
    sendOk(res, { items });
  };

  getByUuid = async (req: Request, res: Response): Promise<void> => {
    const camp = await this.service.getByUuid(String(req.params.uuid));
    sendOk(res, { camp });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const camp = await this.service.create(actorFrom(req), req.body as CreateCampInput);
    sendCreated(res, { camp });
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const camp = await this.service.updateStatus(
      actorFrom(req),
      String(req.params.uuid),
      req.body as UpdateCampStatusInput,
    );
    sendOk(res, { camp });
  };

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.registerDonor(String(req.params.uuid), req.auth!.userId);
    sendCreated(res, result);
  };

  checkin = async (req: Request, res: Response): Promise<void> => {
    const { checkinToken } = req.body as CampCheckinInput;
    const attendee = await this.service.checkinByToken(
      actorFrom(req),
      String(req.params.uuid),
      checkinToken,
    );
    sendOk(res, { attendee });
  };

  attendance = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getAttendance(actorFrom(req), String(req.params.uuid));
    sendOk(res, result);
  };
}
