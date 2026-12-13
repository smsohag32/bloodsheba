import type { Request, Response } from 'express';
import { sendOk } from '../../common/http.js';
import type { AdminService } from './admin.service.js';

export class AdminController {
  constructor(private readonly service: AdminService) {}

  analytics = async (_req: Request, res: Response): Promise<void> => {
    const analytics = await this.service.getAnalytics();
    sendOk(res, { analytics });
  };

  auditLogs = async (req: Request, res: Response): Promise<void> => {
    const q = req.query as unknown as {
      action?: string;
      entityType?: string;
      page: number;
      pageSize: number;
    };
    const result = await this.service.listAuditLogs(q);
    sendOk(res, result);
  };
}
