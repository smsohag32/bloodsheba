import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { OrganizationType } from '../../shared/domain.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import type {
  AddMemberInput,
  CreateOrganizationInput,
  ImportDonorsCsvInput,
} from './organization.schema.js';
import type { OrganizationService } from './organization.service.js';

function actorFrom(req: Request): ActorContext {
  return {
    userId: req.auth!.userId,
    role: req.auth!.role,
    ipAddress: req.ip ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.requestId,
  };
}

export class OrganizationController {
  constructor(private readonly service: OrganizationService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const type = typeof req.query.type === 'string' ? (req.query.type as OrganizationType) : undefined;
    const items = await this.service.list(type);
    sendOk(res, { items });
  };

  getBySlug = async (req: Request, res: Response): Promise<void> => {
    const organization = await this.service.getBySlug(String(req.params.slug));
    sendOk(res, { organization });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const organization = await this.service.create(
      actorFrom(req),
      req.body as CreateOrganizationInput,
    );
    sendCreated(res, { organization });
  };

  listMembers = async (req: Request, res: Response): Promise<void> => {
    const items = await this.service.listMembers(Number(req.params.organizationId));
    sendOk(res, { items });
  };

  addMember = async (req: Request, res: Response): Promise<void> => {
    const member = await this.service.addMember(
      actorFrom(req),
      Number(req.params.organizationId),
      req.body as AddMemberInput,
    );
    sendCreated(res, { member });
  };

  endorseMember = async (req: Request, res: Response): Promise<void> => {
    const member = await this.service.endorseMember(
      actorFrom(req),
      Number(req.params.organizationId),
      Number(req.params.userId),
    );
    sendOk(res, { member });
  };

  importCsv = async (req: Request, res: Response): Promise<void> => {
    const summary = await this.service.importDonorsCsv(
      actorFrom(req),
      Number(req.params.organizationId),
      req.body as ImportDonorsCsvInput,
    );
    sendOk(res, summary);
  };
}
