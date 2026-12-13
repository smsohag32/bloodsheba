import type { Request, Response } from 'express';
import { sendOk } from '../../common/http.js';
import type { DocumentService } from './document.service.js';

export class DocumentController {
  constructor(private readonly service: DocumentService) {}

  donorCard = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getMyDonorCard(req.auth!.userId);
    sendOk(res, result);
  };

  certificatePdf = async (req: Request, res: Response): Promise<void> => {
    const { filename, buffer } = await this.service.generateCertificatePdf(
      String(req.params.donationUuid),
      { userId: req.auth!.userId, role: req.auth!.role },
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.status(200).send(buffer);
  };
}
