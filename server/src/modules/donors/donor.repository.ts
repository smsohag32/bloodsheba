import { Op, Sequelize, type WhereOptions } from 'sequelize';
import {
  boundingBox,
  boundingBoxWkt,
  fromPoint,
  haversineDistanceKm,
  toPoint,
  type LatLng,
} from '../../database/geo.js';
import type { BloodGroup, EligibilityStatus, Gender } from '../../shared/domain.js';
import { User } from '../users/user.model.js';
import { DonorProfile } from './donor-profile.model.js';

export interface DonorProfileRecord {
  id: number;
  userId: number;
  userUuid: string;
  fullName: string;
  phone: string;
  phoneVerifiedAt: Date | null;
  idVerifiedAt: Date | null;
  bloodGroup: BloodGroup;
  gender: Gender | null;
  dateOfBirth: string | null;
  weightKg: number | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  addressLine: string | null;
  location: LatLng;
  isAvailable: boolean;
  eligibilityStatus: EligibilityStatus;
  lastDonatedAt: Date | null;
  nextEligibleAt: Date | null;
  deferralReason: string | null;
  deferralUntil: Date | null;
  totalDonations: number;
  showOnMap: boolean;
  allowEmergencySms: boolean;
  regularDonorVerifiedAt: Date | null;
}

export interface DonorSearchFilter {
  bloodGroups?: BloodGroup[];
  divisionId?: number;
  districtId?: number;
  upazilaId?: number;
  center?: LatLng;
  radiusKm?: number;
  availableOnly: boolean;
  eligibleOnly: boolean;
  page: number;
  pageSize: number;
}

export interface DonorSearchMatch {
  profile: DonorProfileRecord;
  distanceKm: number | null;
}

export interface DonorSearchPage {
  items: DonorSearchMatch[];
  total: number;
}

export interface DonorUpsertData {
  userId: number;
  bloodGroup: BloodGroup;
  gender: Gender | null;
  dateOfBirth: string | null;
  weightKg: number | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  addressLine: string | null;
  location: LatLng;
  isAvailable: boolean;
  showOnMap: boolean;
  allowEmergencySms: boolean;
  eligibilityStatus: EligibilityStatus;
}

export interface DonorRepository {
  findByUserId(userId: number): Promise<DonorProfileRecord | null>;
  upsert(data: DonorUpsertData): Promise<DonorProfileRecord>;
  updateFields(
    userId: number,
    fields: Partial<{
      isAvailable: boolean;
      showOnMap: boolean;
      allowEmergencySms: boolean;
      eligibilityStatus: EligibilityStatus;
      deferralUntil: Date | null;
      deferralReason: string | null;
      lastDonatedAt: Date | null;
      nextEligibleAt: Date | null;
      totalDonations: number;
    }>,
  ): Promise<DonorProfileRecord | null>;
  search(filter: DonorSearchFilter): Promise<DonorSearchPage>;
  reactivateExpiredCooldowns(now: Date): Promise<number>;
}

function mapProfile(row: DonorProfile): DonorProfileRecord {
  const plain = row.get({ plain: true }) as DonorProfile & { user?: User };
  const user = row.user;
  return {
    id: plain.id,
    userId: plain.userId,
    userUuid: user?.uuid ?? '',
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    phoneVerifiedAt: user?.phoneVerifiedAt ?? null,
    idVerifiedAt: user?.idVerifiedAt ?? null,
    bloodGroup: plain.bloodGroup,
    gender: plain.gender,
    dateOfBirth: plain.dateOfBirth,
    weightKg: plain.weightKg,
    divisionId: plain.divisionId,
    districtId: plain.districtId,
    upazilaId: plain.upazilaId,
    addressLine: plain.addressLine,
    location: fromPoint(plain.location),
    isAvailable: plain.isAvailable,
    eligibilityStatus: plain.eligibilityStatus,
    lastDonatedAt: plain.lastDonatedAt,
    nextEligibleAt: plain.nextEligibleAt,
    deferralReason: plain.deferralReason,
    deferralUntil: plain.deferralUntil,
    totalDonations: plain.totalDonations,
    showOnMap: plain.showOnMap,
    allowEmergencySms: plain.allowEmergencySms,
    regularDonorVerifiedAt: plain.regularDonorVerifiedAt,
  };
}

export class SequelizeDonorRepository implements DonorRepository {
  async findByUserId(userId: number): Promise<DonorProfileRecord | null> {
    const row = await DonorProfile.findOne({
      where: { userId },
      include: [{ model: User, as: 'user', required: true }],
    });
    return row ? mapProfile(row) : null;
  }

  async upsert(data: DonorUpsertData): Promise<DonorProfileRecord> {
    const existing = await DonorProfile.findOne({ where: { userId: data.userId } });
    const point = toPoint(data.location);

    if (existing) {
      await existing.update({
        bloodGroup: data.bloodGroup,
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        weightKg: data.weightKg,
        divisionId: data.divisionId,
        districtId: data.districtId,
        upazilaId: data.upazilaId,
        addressLine: data.addressLine,
        location: point,
        isAvailable: data.isAvailable,
        showOnMap: data.showOnMap,
        allowEmergencySms: data.allowEmergencySms,
        eligibilityStatus: data.eligibilityStatus,
      });
    } else {
      await DonorProfile.create({
        userId: data.userId,
        bloodGroup: data.bloodGroup,
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        weightKg: data.weightKg,
        divisionId: data.divisionId,
        districtId: data.districtId,
        upazilaId: data.upazilaId,
        addressLine: data.addressLine,
        location: point,
        isAvailable: data.isAvailable,
        eligibilityStatus: data.eligibilityStatus,
        lastDonatedAt: null,
        nextEligibleAt: null,
        deferralReason: null,
        deferralUntil: null,
        showOnMap: data.showOnMap,
        allowEmergencySms: data.allowEmergencySms,
        regularDonorVerifiedAt: null,
        deletedAt: null,
      });
    }

    const fresh = await this.findByUserId(data.userId);
    return fresh!;
  }

  async updateFields(
    userId: number,
    fields: Partial<{
      isAvailable: boolean;
      showOnMap: boolean;
      allowEmergencySms: boolean;
      eligibilityStatus: EligibilityStatus;
      deferralUntil: Date | null;
      deferralReason: string | null;
      lastDonatedAt: Date | null;
      nextEligibleAt: Date | null;
      totalDonations: number;
    }>,
  ): Promise<DonorProfileRecord | null> {
    await DonorProfile.update(fields, { where: { userId } });
    return this.findByUserId(userId);
  }

  async search(filter: DonorSearchFilter): Promise<DonorSearchPage> {
    const andConditions: WhereOptions[] = [];

    if (filter.bloodGroups && filter.bloodGroups.length > 0) {
      andConditions.push({ bloodGroup: { [Op.in]: filter.bloodGroups } });
    }
    if (filter.divisionId) andConditions.push({ divisionId: filter.divisionId });
    if (filter.districtId) andConditions.push({ districtId: filter.districtId });
    if (filter.upazilaId) andConditions.push({ upazilaId: filter.upazilaId });
    if (filter.availableOnly) andConditions.push({ isAvailable: true });
    if (filter.eligibleOnly) andConditions.push({ eligibilityStatus: 'eligible' });

    if (filter.center && filter.radiusKm) {
      const wkt = boundingBoxWkt(boundingBox(filter.center, filter.radiusKm));
      andConditions.push(
        Sequelize.where(
          Sequelize.fn('MBRContains', Sequelize.fn('ST_GeomFromText', wkt), Sequelize.col('DonorProfile.location')),
          1,
        ),
      );
    }

    const rows = await DonorProfile.findAll({
      where: andConditions.length > 0 ? { [Op.and]: andConditions } : undefined,
      include: [
        {
          model: User,
          as: 'user',
          required: true,
          where: { status: 'active' },
        },
      ],
    });

    const mapped: DonorSearchMatch[] = [];
    for (const row of rows) {
      const profile = mapProfile(row);
      const distanceKm = filter.center
        ? haversineDistanceKm(filter.center, profile.location)
        : null;

      if (filter.radiusKm !== undefined && distanceKm !== null && distanceKm > filter.radiusKm) {
        continue;
      }
      mapped.push({ profile, distanceKm });
    }

    mapped.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return b.profile.totalDonations - a.profile.totalDonations;
    });

    const total = mapped.length;
    const offset = (filter.page - 1) * filter.pageSize;
    return {
      items: mapped.slice(offset, offset + filter.pageSize),
      total,
    };
  }

  async reactivateExpiredCooldowns(now: Date): Promise<number> {
    const [affected] = await DonorProfile.update(
      { eligibilityStatus: 'eligible', nextEligibleAt: null },
      {
        where: {
          eligibilityStatus: 'cooldown',
          nextEligibleAt: { [Op.lte]: now },
        },
      },
    );
    return affected;
  }
}
