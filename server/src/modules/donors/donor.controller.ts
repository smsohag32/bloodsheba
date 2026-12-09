import type { Request, Response } from 'express';
import { sendOk } from '../../common/http.js';
import type {
  CompatibilityQuery,
  DonorSearchQuery,
  UpdateAvailabilityInput,
  UpsertDonorProfileInput,
} from './donor.schema.js';
import type { DonorService } from './donor.service.js';

export class DonorController {
  constructor(private readonly donorService: DonorService) {}

  search = async (req: Request, res: Response): Promise<void> => {
    const result = await this.donorService.searchDonors(req.query as unknown as DonorSearchQuery);
    sendOk(res, result);
  };

  compatibility = async (req: Request, res: Response): Promise<void> => {
    const result = this.donorService.getCompatibility(req.query as unknown as CompatibilityQuery);
    sendOk(res, result);
  };

  getMe = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.donorService.getMyProfile(req.auth!.userId);
    sendOk(res, { profile });
  };

  upsertMe = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.donorService.upsertMyProfile(
      req.auth!.userId,
      req.body as UpsertDonorProfileInput,
    );
    sendOk(res, { profile });
  };

  updateAvailability = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.donorService.updateAvailability(
      req.auth!.userId,
      req.body as UpdateAvailabilityInput,
    );
    sendOk(res, { profile });
  };
}
