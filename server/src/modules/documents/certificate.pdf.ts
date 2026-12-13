import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { BloodComponent, BloodGroup } from '../../shared/domain.js';

export interface CertificateData {
  certificateUuid: string;
  donorName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  donatedAt: Date;
  locationName: string | null;
  verificationUrl: string;
}

const COMPONENT_LABELS: Record<BloodComponent, string> = {
  whole_blood: 'Whole Blood',
  packed_rbc: 'Packed Red Blood Cells',
  platelets: 'Platelets',
  plasma: 'Plasma',
};

export async function renderDonationCertificatePdf(data: CertificateData): Promise<Buffer> {
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, { width: 120, margin: 1 });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 48 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Subtle border frame
    doc
      .rect(24, 24, doc.page.width - 48, doc.page.height - 48)
      .lineWidth(2)
      .strokeColor('#991b1b')
      .stroke();

    doc
      .fontSize(14)
      .fillColor('#991b1b')
      .text('BLOODSHEBA', { align: 'center', characterSpacing: 3 });

    doc.moveDown(0.5);
    doc
      .fontSize(30)
      .fillColor('#111827')
      .text('Certificate of Voluntary Blood Donation', { align: 'center' });

    doc.moveDown(1.2);
    doc
      .fontSize(13)
      .fillColor('#4b5563')
      .text('This certificate is presented with gratitude to', { align: 'center' });

    doc.moveDown(0.6);
    doc.fontSize(26).fillColor('#111827').text(data.donorName, { align: 'center' });

    doc.moveDown(0.8);
    const formattedDate = data.donatedAt.toISOString().slice(0, 10);
    const locationText = data.locationName ? ` at ${data.locationName}` : '';
    doc
      .fontSize(13)
      .fillColor('#374151')
      .text(
        `For voluntarily donating ${COMPONENT_LABELS[data.component]} (${data.bloodGroup}) on ${formattedDate}${locationText}.`,
        { align: 'center' },
      );

    doc.moveDown(1.5);
    doc.image(qrBuffer, doc.page.width - 170, doc.page.height - 175, { width: 100, height: 100 });

    doc
      .fontSize(9)
      .fillColor('#6b7280')
      .text(`Certificate ID: ${data.certificateUuid}`, 48, doc.page.height - 95);
    doc.text('Verify authenticity by scanning the QR code.', 48, doc.page.height - 80);

    doc.end();
  });
}
