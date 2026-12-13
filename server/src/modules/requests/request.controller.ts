import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type {
  CancelRequestInput,
  CreateBloodRequestInput,
  ListRequestsQuery,
  RespondToRequestInput,
  UpdateResponseStatusInput,
} from './request.schema.js';
import type { RequestService } from './request.service.js';

export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const request = await this.requestService.createRequest(
      req.auth!.userId,
      req.body as CreateBloodRequestInput,
    );
    sendCreated(res, { request });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const result = await this.requestService.listRequests(
      req.query as unknown as ListRequestsQuery,
      req.auth?.userId ?? null,
    );
    sendOk(res, result);
  };

  getByUuid = async (req: Request, res: Response): Promise<void> => {
    const request = await this.requestService.getRequestByUuid(
      String(req.params.uuid),
      req.auth?.userId ?? null,
    );
    sendOk(res, { request });
  };

  respond = async (req: Request, res: Response): Promise<void> => {
    const response = await this.requestService.respondToRequest(
      String(req.params.uuid),
      req.auth!.userId,
      req.body as RespondToRequestInput,
    );
    sendOk(res, { response });
  };

  updateResponse = async (req: Request, res: Response): Promise<void> => {
    const response = await this.requestService.updateResponseStatus(
      String(req.params.uuid),
      Number(req.params.responseId),
      req.auth!.userId,
      req.body as UpdateResponseStatusInput,
    );
    sendOk(res, { response });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const body = (req.body ?? {}) as CancelRequestInput;
    const request = await this.requestService.cancelRequest(
      String(req.params.uuid),
      req.auth!.userId,
      body.reason,
    );
    sendOk(res, { request });
  };
}
