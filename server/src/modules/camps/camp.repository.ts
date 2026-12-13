import { Op, type WhereOptions } from 'sequelize';
import { fromPoint, toPoint, type LatLng } from '../../database/geo.js';
import type { CampRegistrationStatus, CampStatus } from '../../shared/domain.js';
import { User } from '../users/user.model.js';
import { BloodCamp } from './blood-camp.model.js';
import { CampRegistration } from './camp-registration.model.js';

export interface BloodCampRecord {
  id: number;
  uuid: string;
  organizationId: number;
  title: string;
  description: string | null;
  venueName: string;
  address: string | null;
  divisionId: number;
  districtId: number;
  location: LatLng;
  startsAt: Date;
  endsAt: Date;
  targetDonors: number | null;
  status: CampStatus;
  createdById: number | null;
}

export interface CampRegistrationRecord {
  id: number;
  campId: number;
  userId: number;
  fullName: string;
  phone: string;
  status: CampRegistrationStatus;
  checkinToken: string;
  checkedInAt: Date | null;
  checkedInById: number | null;
  createdAt: Date;
}

export interface CampRepository {
  findByUuid(uuid: string): Promise<BloodCampRecord | null>;
  listPublic(districtId?: number): Promise<BloodCampRecord[]>;
  create(data: Omit<BloodCampRecord, 'id' | 'uuid' | 'status'>): Promise<BloodCampRecord>;
  updateStatus(id: number, status: CampStatus): Promise<BloodCampRecord>;
  findRegistration(campId: number, userId: number): Promise<CampRegistrationRecord | null>;
  findRegistrationByToken(token: string): Promise<CampRegistrationRecord | null>;
  createRegistration(campId: number, userId: number): Promise<CampRegistrationRecord>;
  markCheckedIn(
    registrationId: number,
    checkedInById: number,
    at: Date,
  ): Promise<CampRegistrationRecord>;
  listRegistrations(campId: number): Promise<CampRegistrationRecord[]>;
}

function mapCamp(row: BloodCamp): BloodCampRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    uuid: plain.uuid,
    organizationId: plain.organizationId,
    title: plain.title,
    description: plain.description,
    venueName: plain.venueName,
    address: plain.address,
    divisionId: plain.divisionId,
    districtId: plain.districtId,
    location: fromPoint(plain.location),
    startsAt: plain.startsAt,
    endsAt: plain.endsAt,
    targetDonors: plain.targetDonors,
    status: plain.status,
    createdById: plain.createdById,
  };
}

function mapRegistration(row: CampRegistration & { user?: User }): CampRegistrationRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    campId: plain.campId,
    userId: plain.userId,
    fullName: row.user?.fullName ?? '',
    phone: row.user?.phone ?? '',
    status: plain.status,
    checkinToken: plain.checkinToken,
    checkedInAt: plain.checkedInAt,
    checkedInById: plain.checkedInById,
    createdAt: plain.createdAt,
  };
}

export class SequelizeCampRepository implements CampRepository {
  async findByUuid(uuid: string): Promise<BloodCampRecord | null> {
    const row = await BloodCamp.findOne({ where: { uuid } });
    return row ? mapCamp(row) : null;
  }

  async listPublic(districtId?: number): Promise<BloodCampRecord[]> {
    const where: WhereOptions = { status: { [Op.in]: ['published', 'ongoing'] } };
    if (districtId) where.districtId = districtId;
    const rows = await BloodCamp.findAll({ where, order: [['startsAt', 'ASC']] });
    return rows.map(mapCamp);
  }

  async create(data: Omit<BloodCampRecord, 'id' | 'uuid' | 'status'>): Promise<BloodCampRecord> {
    const row = await BloodCamp.create({
      organizationId: data.organizationId,
      title: data.title,
      description: data.description,
      venueName: data.venueName,
      address: data.address,
      divisionId: data.divisionId,
      districtId: data.districtId,
      location: toPoint(data.location),
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      targetDonors: data.targetDonors,
      createdById: data.createdById,
      deletedAt: null,
    });
    return mapCamp(row);
  }

  async updateStatus(id: number, status: CampStatus): Promise<BloodCampRecord> {
    await BloodCamp.update({ status }, { where: { id } });
    const row = await BloodCamp.findByPk(id);
    return mapCamp(row!);
  }

  async findRegistration(campId: number, userId: number): Promise<CampRegistrationRecord | null> {
    const row = await CampRegistration.findOne({
      where: { campId, userId },
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    return row ? mapRegistration(row as CampRegistration & { user?: User }) : null;
  }

  async findRegistrationByToken(token: string): Promise<CampRegistrationRecord | null> {
    const row = await CampRegistration.findOne({
      where: { checkinToken: token },
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    return row ? mapRegistration(row as CampRegistration & { user?: User }) : null;
  }

  async createRegistration(campId: number, userId: number): Promise<CampRegistrationRecord> {
    const created = await CampRegistration.create({
      campId,
      userId,
      checkedInAt: null,
      checkedInById: null,
      donationLogId: null,
    });
    const fresh = await CampRegistration.findByPk(created.id, {
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    return mapRegistration(fresh as CampRegistration & { user?: User });
  }

  async markCheckedIn(
    registrationId: number,
    checkedInById: number,
    at: Date,
  ): Promise<CampRegistrationRecord> {
    await CampRegistration.update(
      { status: 'checked_in', checkedInById, checkedInAt: at },
      { where: { id: registrationId } },
    );
    const fresh = await CampRegistration.findByPk(registrationId, {
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    return mapRegistration(fresh as CampRegistration & { user?: User });
  }

  async listRegistrations(campId: number): Promise<CampRegistrationRecord[]> {
    const rows = await CampRegistration.findAll({
      where: { campId },
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
      order: [['createdAt', 'ASC']],
    });
    return rows.map((r) => mapRegistration(r as CampRegistration & { user?: User }));
  }
}
