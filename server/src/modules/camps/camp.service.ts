import QRCode from 'qrcode';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors.js';
import { maskPhone } from '../../common/phone.js';
import type { OrgMembershipLookup } from '../../middleware/auth.js';
import { hasOrgPermission, type OrgPermission } from '../auth/permissions.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import type { BloodCampRecord, CampRepository } from './camp.repository.js';
import type { CreateCampInput, UpdateCampStatusInput } from './camp.schema.js';

export class CampService {
  constructor(
    private readonly repo: CampRepository,
    private readonly lookupOrgRole: OrgMembershipLookup,
  ) {}

  async listPublic(districtId?: number): Promise<BloodCampRecord[]> {
    return this.repo.listPublic(districtId);
  }

  async getByUuid(uuid: string): Promise<BloodCampRecord> {
    const camp = await this.repo.findByUuid(uuid);
    if (!camp) {
      throw new NotFoundError('Blood camp not found', 'CAMP_NOT_FOUND');
    }
    return camp;
  }

  async create(actor: ActorContext, input: CreateCampInput): Promise<BloodCampRecord> {
    await this.assertOrgPermission(actor, input.organizationId, 'org:manage_camps');
    return this.repo.create({
      organizationId: input.organizationId,
      title: input.title,
      description: input.description ?? null,
      venueName: input.venueName,
      address: input.address ?? null,
      divisionId: input.divisionId,
      districtId: input.districtId,
      location: { lat: input.lat, lng: input.lng },
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      targetDonors: input.targetDonors ?? null,
      createdById: actor.userId,
    });
  }

  async updateStatus(
    actor: ActorContext,
    uuid: string,
    input: UpdateCampStatusInput,
  ): Promise<BloodCampRecord> {
    const camp = await this.getByUuid(uuid);
    await this.assertOrgPermission(actor, camp.organizationId, 'org:manage_camps');
    return this.repo.updateStatus(camp.id, input.status);
  }

  async registerDonor(uuid: string, userId: number) {
    const camp = await this.getByUuid(uuid);
    if (camp.status !== 'published' && camp.status !== 'ongoing') {
      throw new ConflictError('Camp is not open for registration', 'CAMP_NOT_OPEN');
    }

    const existing = await this.repo.findRegistration(camp.id, userId);
    const registration = existing ?? (await this.repo.createRegistration(camp.id, userId));
    const qrPayload = JSON.stringify({
      type: 'bloodsheba_camp_checkin',
      campUuid: camp.uuid,
      token: registration.checkinToken,
    });
    const qrDataUrl = await QRCode.toDataURL(qrPayload);

    return {
      registration: {
        id: registration.id,
        status: registration.status,
        checkinToken: registration.checkinToken,
        checkedInAt: registration.checkedInAt,
      },
      qrDataUrl,
    };
  }

  async checkinByToken(actor: ActorContext, uuid: string, checkinToken: string) {
    const camp = await this.getByUuid(uuid);
    await this.assertOrgPermission(actor, camp.organizationId, 'org:checkin_camps');

    const reg = await this.repo.findRegistrationByToken(checkinToken);
    if (!reg || reg.campId !== camp.id) {
      throw new NotFoundError('Invalid check-in token for this camp', 'INVALID_CHECKIN_TOKEN');
    }
    if (reg.status === 'checked_in' || reg.status === 'donated') {
      throw new ConflictError('Donor is already checked in', 'ALREADY_CHECKED_IN');
    }

    const updated = await this.repo.markCheckedIn(reg.id, actor.userId, new Date());
    return {
      id: updated.id,
      fullName: updated.fullName,
      phone: maskPhone(updated.phone),
      status: updated.status,
      checkedInAt: updated.checkedInAt,
    };
  }

  async getAttendance(actor: ActorContext, uuid: string) {
    const camp = await this.getByUuid(uuid);
    await this.assertOrgPermission(actor, camp.organizationId, 'org:checkin_camps');

    const rows = await this.repo.listRegistrations(camp.id);
    const checkedInCount = rows.filter(
      (r) => r.status === 'checked_in' || r.status === 'donated',
    ).length;
    const donatedCount = rows.filter((r) => r.status === 'donated').length;

    return {
      summary: {
        totalRegistered: rows.length,
        checkedIn: checkedInCount,
        donated: donatedCount,
      },
      attendees: rows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        phone: maskPhone(r.phone),
        status: r.status,
        checkedInAt: r.checkedInAt,
      })),
    };
  }

  private async assertOrgPermission(
    actor: ActorContext,
    organizationId: number,
    permission: OrgPermission,
  ): Promise<void> {
    if (actor.role === 'super_admin') return;
    const memberRole = await this.lookupOrgRole(actor.userId, organizationId);
    if (!memberRole || !hasOrgPermission(memberRole, permission)) {
      throw new ForbiddenError('Insufficient camp management permissions');
    }
  }
}
