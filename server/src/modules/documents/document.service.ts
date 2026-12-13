import QRCode from 'qrcode';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors.js';
import type {
  BloodComponent,
  BloodGroup,
  DonationVerificationStatus,
  PlatformRole,
} from '../../shared/domain.js';
import { DonationLog } from '../donors/donation-log.model.js';
import type { DonorRepository } from '../donors/donor.repository.js';
import { User } from '../users/user.model.js';
import { renderDonationCertificatePdf } from './certificate.pdf.js';

export interface DonationLookupRecord {
  uuid: string;
  donorId: number;
  donorName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  donatedAt: Date;
  locationName: string | null;
  verificationStatus: DonationVerificationStatus;
}

export interface DonationLookupStore {
  findByUuid(uuid: string): Promise<DonationLookupRecord | null>;
}

export class SequelizeDonationLookupStore implements DonationLookupStore {
  async findByUuid(uuid: string): Promise<DonationLookupRecord | null> {
    const row = (await DonationLog.findOne({
      where: { uuid },
      include: [{ model: User, as: 'donor', attributes: ['id', 'fullName'] }],
    })) as (DonationLog & { donor?: User }) | null;

    if (!row) return null;
    const plain = row.get({ plain: true });
    return {
      uuid: plain.uuid,
      donorId: plain.donorId,
      donorName: row.donor?.fullName ?? 'Voluntary Donor',
      bloodGroup: plain.bloodGroup,
      component: plain.component,
      donatedAt: plain.donatedAt,
      locationName: plain.locationName,
      verificationStatus: plain.verificationStatus,
    };
  }
}

function resolveMilestones(totalDonations: number): string[] {
  const milestones: string[] = [];
  if (totalDonations >= 1) milestones.push('First-Time Lifesaver');
  if (totalDonations >= 5) milestones.push('5+ Donations');
  if (totalDonations >= 10) milestones.push('10+ Donations Hero');
  if (totalDonations >= 25) milestones.push('Silver Donor (25+)');
  return milestones;
}

export class DocumentService {
  constructor(
    private readonly donorRepo: DonorRepository,
    private readonly donationLookup: DonationLookupStore,
    private readonly appUrl: string,
  ) {}

  async getMyDonorCard(userId: number) {
    const profile = await this.donorRepo.findByUserId(userId);
    if (!profile) {
      throw new NotFoundError('Donor profile not found', 'DONOR_PROFILE_NOT_FOUND');
    }

    const verifyUrl = `${this.appUrl}/verify/donor/${profile.userUuid}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl);

    return {
      donorCard: {
        donorUuid: profile.userUuid,
        fullName: profile.fullName,
        bloodGroup: profile.bloodGroup,
        totalDonations: profile.totalDonations,
        eligibilityStatus: profile.eligibilityStatus,
        badges: {
          phoneVerified: profile.phoneVerifiedAt !== null,
          idVerified: profile.idVerifiedAt !== null,
          regularDonor: profile.regularDonorVerifiedAt !== null,
        },
        milestones: resolveMilestones(profile.totalDonations),
        verificationUrl: verifyUrl,
        qrDataUrl,
      },
    };
  }

  async generateCertificatePdf(
    donationUuid: string,
    actor: { userId: number; role: PlatformRole },
  ): Promise<{ filename: string; buffer: Buffer }> {
    const donation = await this.donationLookup.findByUuid(donationUuid);
    if (!donation) {
      throw new NotFoundError('Donation record not found', 'DONATION_NOT_FOUND');
    }

    const isOwner = donation.donorId === actor.userId;
    const isPrivileged = actor.role === 'moderator' || actor.role === 'super_admin';
    if (!isOwner && !isPrivileged) {
      throw new ForbiddenError('You are not authorized to download this certificate');
    }

    if (donation.verificationStatus !== 'verified') {
      throw new ConflictError(
        'Certificates are only issued for verified donations',
        'DONATION_NOT_VERIFIED',
      );
    }

    const buffer = await renderDonationCertificatePdf({
      certificateUuid: donation.uuid,
      donorName: donation.donorName,
      bloodGroup: donation.bloodGroup,
      component: donation.component,
      donatedAt: donation.donatedAt,
      locationName: donation.locationName,
      verificationUrl: `${this.appUrl}/verify/certificate/${donation.uuid}`,
    });

    return {
      filename: `bloodsheba-certificate-${donation.uuid.slice(0, 8)}.pdf`,
      buffer,
    };
  }
}
