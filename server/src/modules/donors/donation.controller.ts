import type { Request, Response } from 'express';
import { sendCreated, sendOk } from '../../common/http.js';
import type { LogDonationInput, VerifyDonationInput } from './donation.schema.js';
import type { DonationService } from './donation.service.js';

export class DonationController {
  constructor(private readonly donationService: DonationService) {}

  log = async (req: Request, res: Response): Promise<void> => {
    const donation = await this.donationService.logDonation(
      req.auth!.userId,
      req.body as LogDonationInput,
    );
    sendCreated(res, { donation });
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    const items = await this.donationService.listMyDonations(req.auth!.userId);
    sendOk(res, { items });
  };

  verify = async (req: Request, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    const donation = await this.donationService.verifyDonation(
      id,
      req.auth!.userId,
      req.body as VerifyDonationInput,
    );
    sendOk(res, { donation });
  };
}
