import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import type {
  CreateReportInput,
  ListReportsQuery,
  ResolveReportInput,
  SuspendUserInput,
} from './moderation.schema.js';
import type { ModerationService } from './moderation.service.js';

function actorFrom(req: Request): ActorContext {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role,
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.requestId,
  };
}

export class ModerationController {
  constructor(private readonly service: ModerationService) {}

  createReport = async (req: Request, res: Response): Promise<void> => {
    const report = await this.service.createReport(
      req.auth!.userId,
      req.body as CreateReportInput,
    );
    sendCreated(res, { report });
  };

  listReports = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.listReports(req.query as unknown as ListReportsQuery);
    sendOk(res, result);
  };

  updateReport = async (req: Request, res: Response): Promise<void> => {
    const report = await this.service.updateReport(
      actorFrom(req),
      Number(req.params.id),
      req.body as ResolveReportInput,
    );
    sendOk(res, { report });
  };

  verifyUser = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.verifyUserId(actorFrom(req), Number(req.params.userId));
    sendOk(res, result);
  };

  suspendUser = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.suspendUser(
      actorFrom(req),
      Number(req.params.userId),
      req.body as SuspendUserInput,
    );
    sendOk(res, result);
  };
}
