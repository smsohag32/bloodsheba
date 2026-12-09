import type {
  BloodComponent,
  BloodGroup,
  DonationVerificationStatus,
} from '../../shared/domain.js';
import { DonationLog, type ScreeningFlags } from './donation-log.model.js';

export interface DonationLogRecord {
  id: number;
  uuid: string;
  donorId: number;
  requestId: number | null;
  campId: number | null;
  bloodBankId: number | null;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  volumeMl: number | null;
  donatedAt: Date;
  locationName: string | null;
  verificationStatus: DonationVerificationStatus;
  verifiedById: number | null;
  verifiedAt: Date | null;
  nextEligibleAt: Date | null;
  screening: ScreeningFlags | null;
  createdAt: Date;
}

export interface CreateDonationData {
  donorId: number;
  requestId: number | null;
  campId: number | null;
  bloodBankId: number | null;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  volumeMl: number | null;
  donatedAt: Date;
  locationName: string | null;
  screening: ScreeningFlags | null;
}

export interface DonationRepository {
  create(data: CreateDonationData): Promise<DonationLogRecord>;
  findById(id: number): Promise<DonationLogRecord | null>;
  listByDonorId(donorId: number): Promise<DonationLogRecord[]>;
  updateVerification(
    id: number,
    fields: {
      verificationStatus: DonationVerificationStatus;
      verifiedById: number;
      verifiedAt: Date;
      nextEligibleAt: Date | null;
    },
  ): Promise<DonationLogRecord>;
}

function toRecord(row: DonationLog): DonationLogRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    uuid: plain.uuid,
    donorId: plain.donorId,
    requestId: plain.requestId,
    campId: plain.campId,
    bloodBankId: plain.bloodBankId,
    bloodGroup: plain.bloodGroup,
    component: plain.component,
    units: plain.units,
    volumeMl: plain.volumeMl,
    donatedAt: plain.donatedAt,
    locationName: plain.locationName,
    verificationStatus: plain.verificationStatus,
    verifiedById: plain.verifiedById,
    verifiedAt: plain.verifiedAt,
    nextEligibleAt: plain.nextEligibleAt,
    screening: plain.screening,
    createdAt: plain.createdAt,
  };
}

export class SequelizeDonationRepository implements DonationRepository {
  async create(data: CreateDonationData): Promise<DonationLogRecord> {
    const row = await DonationLog.create({
      donorId: data.donorId,
      requestId: data.requestId,
      campId: data.campId,
      bloodBankId: data.bloodBankId,
      bloodGroup: data.bloodGroup,
      component: data.component,
      units: data.units,
      volumeMl: data.volumeMl,
      donatedAt: data.donatedAt,
      locationName: data.locationName,
      verifiedById: null,
      verifiedAt: null,
      nextEligibleAt: null,
      screening: data.screening,
      certificateKey: null,
      deletedAt: null,
    });
    return toRecord(row);
  }

  async findById(id: number): Promise<DonationLogRecord | null> {
    const row = await DonationLog.findByPk(id);
    return row ? toRecord(row) : null;
  }

  async listByDonorId(donorId: number): Promise<DonationLogRecord[]> {
    const rows = await DonationLog.findAll({
      where: { donorId },
      order: [['donatedAt', 'DESC']],
    });
    return rows.map(toRecord);
  }

  async updateVerification(
    id: number,
    fields: {
      verificationStatus: DonationVerificationStatus;
      verifiedById: number;
      verifiedAt: Date;
      nextEligibleAt: Date | null;
    },
  ): Promise<DonationLogRecord> {
    await DonationLog.update(fields, { where: { id } });
    const fresh = await this.findById(id);
    return fresh!;
  }
}
