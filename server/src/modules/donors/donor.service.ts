import { NotFoundError } from '../../common/errors.js';
import { maskPhone } from '../../common/phone.js';
import { anonymizeLocation, type LatLng } from '../../database/geo.js';
import type { BloodGroup, EligibilityStatus } from '../../shared/domain.js';
import {
  CLINICAL_COMPATIBILITY_DISCLAIMER,
  getCompatibleDonorGroups,
  type CompatibilityLookupResult,
} from './compatibility.js';
import type { DonorProfileRecord, DonorRepository } from './donor.repository.js';
import type {
  CompatibilityQuery,
  DonorSearchQuery,
  UpdateAvailabilityInput,
  UpsertDonorProfileInput,
} from './donor.schema.js';
import { evaluateDonorEligibility, type EligibilityEvaluation } from './eligibility.js';

export interface PublicDonorCard {
  donorUuid: string;
  fullName: string;
  maskedPhone: string;
  bloodGroup: BloodGroup;
  isExactMatch: boolean;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  approximateLocation: LatLng | null;
  distanceKm: number | null;
  isAvailable: boolean;
  eligibilityStatus: EligibilityStatus;
  totalDonations: number;
  badges: {
    phoneVerified: boolean;
    idVerified: boolean;
    regularDonor: boolean;
  };
}

export interface SelfDonorProfileView {
  id: number;
  userId: number;
  bloodGroup: BloodGroup;
  gender: DonorProfileRecord['gender'];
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
  totalDonations: number;
  lastDonatedAt: Date | null;
  eligibility: EligibilityEvaluation;
}

export interface DonorSearchResponse {
  items: PublicDonorCard[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  compatibility: CompatibilityLookupResult | null;
  disclaimer: string;
}

function toSelfView(profile: DonorProfileRecord): SelfDonorProfileView {
  const eligibility = evaluateDonorEligibility({
    eligibilityStatus: profile.eligibilityStatus,
    nextEligibleAt: profile.nextEligibleAt,
    deferralUntil: profile.deferralUntil,
    deferralReason: profile.deferralReason,
    weightKg: profile.weightKg,
    dateOfBirth: profile.dateOfBirth,
  });

  return {
    id: profile.id,
    userId: profile.userId,
    bloodGroup: profile.bloodGroup,
    gender: profile.gender,
    dateOfBirth: profile.dateOfBirth,
    weightKg: profile.weightKg,
    divisionId: profile.divisionId,
    districtId: profile.districtId,
    upazilaId: profile.upazilaId,
    addressLine: profile.addressLine,
    location: profile.location,
    isAvailable: profile.isAvailable,
    showOnMap: profile.showOnMap,
    allowEmergencySms: profile.allowEmergencySms,
    totalDonations: profile.totalDonations,
    lastDonatedAt: profile.lastDonatedAt,
    eligibility,
  };
}

function toPublicCard(
  profile: DonorProfileRecord,
  distanceKm: number | null,
  requestedBloodGroup?: BloodGroup,
): PublicDonorCard {
  const eligibility = evaluateDonorEligibility({
    eligibilityStatus: profile.eligibilityStatus,
    nextEligibleAt: profile.nextEligibleAt,
    deferralUntil: profile.deferralUntil,
    deferralReason: profile.deferralReason,
    weightKg: profile.weightKg,
    dateOfBirth: profile.dateOfBirth,
  });

  return {
    donorUuid: profile.userUuid,
    fullName: profile.fullName,
    maskedPhone: maskPhone(profile.phone),
    bloodGroup: profile.bloodGroup,
    isExactMatch: requestedBloodGroup ? profile.bloodGroup === requestedBloodGroup : true,
    divisionId: profile.divisionId,
    districtId: profile.districtId,
    upazilaId: profile.upazilaId,
    approximateLocation: profile.showOnMap ? anonymizeLocation(profile.location) : null,
    distanceKm,
    isAvailable: profile.isAvailable,
    eligibilityStatus: eligibility.status,
    totalDonations: profile.totalDonations,
    badges: {
      phoneVerified: profile.phoneVerifiedAt !== null,
      idVerified: profile.idVerifiedAt !== null,
      regularDonor: profile.regularDonorVerifiedAt !== null,
    },
  };
}

export class DonorService {
  constructor(private readonly repo: DonorRepository) {}

  async getMyProfile(userId: number): Promise<SelfDonorProfileView> {
    const profile = await this.repo.findByUserId(userId);
    if (!profile) {
      throw new NotFoundError('Donor profile not created yet', 'DONOR_PROFILE_NOT_FOUND');
    }
    return toSelfView(profile);
  }

  async upsertMyProfile(
    userId: number,
    input: UpsertDonorProfileInput,
  ): Promise<SelfDonorProfileView> {
    const existing = await this.repo.findByUserId(userId);
    const evaluation = evaluateDonorEligibility({
      eligibilityStatus: existing?.eligibilityStatus ?? 'eligible',
      nextEligibleAt: existing?.nextEligibleAt ?? null,
      deferralUntil: existing?.deferralUntil ?? null,
      deferralReason: existing?.deferralReason ?? null,
      weightKg: input.weightKg ?? existing?.weightKg ?? null,
      dateOfBirth: input.dateOfBirth ?? existing?.dateOfBirth ?? null,
    });

    const saved = await this.repo.upsert({
      userId,
      bloodGroup: input.bloodGroup,
      gender: input.gender ?? existing?.gender ?? null,
      dateOfBirth: input.dateOfBirth ?? existing?.dateOfBirth ?? null,
      weightKg: input.weightKg ?? existing?.weightKg ?? null,
      divisionId: input.divisionId,
      districtId: input.districtId,
      upazilaId: input.upazilaId ?? null,
      addressLine: input.addressLine ?? null,
      location: { lat: input.lat, lng: input.lng },
      isAvailable: input.isAvailable ?? existing?.isAvailable ?? true,
      showOnMap: input.showOnMap ?? existing?.showOnMap ?? true,
      allowEmergencySms: input.allowEmergencySms ?? existing?.allowEmergencySms ?? true,
      eligibilityStatus: evaluation.status,
    });

    return toSelfView(saved);
  }

  async updateAvailability(
    userId: number,
    input: UpdateAvailabilityInput,
  ): Promise<SelfDonorProfileView> {
    const existing = await this.repo.findByUserId(userId);
    if (!existing) {
      throw new NotFoundError('Donor profile not created yet', 'DONOR_PROFILE_NOT_FOUND');
    }

    const nextDeferralUntil =
      input.deferralUntil !== undefined ? input.deferralUntil : existing.deferralUntil;
    const nextDeferralReason =
      input.deferralReason !== undefined ? input.deferralReason : existing.deferralReason;

    const evaluation = evaluateDonorEligibility({
      eligibilityStatus: existing.eligibilityStatus,
      nextEligibleAt: existing.nextEligibleAt,
      deferralUntil: nextDeferralUntil,
      deferralReason: nextDeferralReason,
      weightKg: existing.weightKg,
      dateOfBirth: existing.dateOfBirth,
    });

    const updated = await this.repo.updateFields(userId, {
      ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
      ...(input.showOnMap !== undefined ? { showOnMap: input.showOnMap } : {}),
      ...(input.allowEmergencySms !== undefined
        ? { allowEmergencySms: input.allowEmergencySms }
        : {}),
      ...(input.deferralUntil !== undefined ? { deferralUntil: input.deferralUntil } : {}),
      ...(input.deferralReason !== undefined ? { deferralReason: input.deferralReason } : {}),
      eligibilityStatus: evaluation.status,
    });

    return toSelfView(updated!);
  }

  async searchDonors(query: DonorSearchQuery): Promise<DonorSearchResponse> {
    const compatibility = query.bloodGroup
      ? getCompatibleDonorGroups(query.bloodGroup, query.component, query.includeCompatible)
      : null;

    const pageResult = await this.repo.search({
      bloodGroups: compatibility?.donorBloodGroups,
      divisionId: query.divisionId,
      districtId: query.districtId,
      upazilaId: query.upazilaId,
      center:
        query.lat !== undefined && query.lng !== undefined
          ? { lat: query.lat, lng: query.lng }
          : undefined,
      radiusKm: query.radiusKm,
      availableOnly: query.availableOnly,
      eligibleOnly: query.eligibleOnly,
      page: query.page,
      pageSize: query.pageSize,
    });

    const items = pageResult.items.map(({ profile, distanceKm }) =>
      toPublicCard(profile, distanceKm, query.bloodGroup),
    );

    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: pageResult.total,
        totalPages: Math.max(1, Math.ceil(pageResult.total / query.pageSize)),
      },
      compatibility,
      disclaimer: CLINICAL_COMPATIBILITY_DISCLAIMER,
    };
  }

  getCompatibility(query: CompatibilityQuery): CompatibilityLookupResult {
    return getCompatibleDonorGroups(query.bloodGroup, query.component, query.includeCompatible);
  }
}
