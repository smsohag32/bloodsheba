import { Op, type WhereOptions } from 'sequelize';
import { fromPoint, toPoint, type LatLng } from '../../database/geo.js';
import type {
  BloodComponent,
  BloodGroup,
  Gender,
  RequestStatus,
  ResponseSource,
  ResponseStatus,
  UrgencyLevel,
} from '../../shared/domain.js';
import { User } from '../users/user.model.js';
import { BloodRequest } from './blood-request.model.js';
import { RequestResponse } from './request-response.model.js';

export interface RequestResponseRecord {
  id: number;
  requestId: number;
  donorId: number;
  donorUuid: string;
  donorName: string;
  donorPhone: string;
  status: ResponseStatus;
  source: ResponseSource;
  distanceKm: number | null;
  notifiedAt: Date | null;
  respondedAt: Date | null;
  etaMinutes: number | null;
  etaUpdatedAt: Date | null;
  arrivedAt: Date | null;
  donatedAt: Date | null;
  contactRevealedAt: Date | null;
  declineReason: string | null;
  createdAt: Date;
}

export interface BloodRequestRecord {
  id: number;
  uuid: string;
  requesterId: number;
  patientName: string;
  patientAge: number | null;
  patientGender: Gender | null;
  medicalCondition: string | null;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  unitsFulfilled: number;
  allowCompatible: boolean;
  hospitalName: string;
  bloodBankId: number | null;
  hospitalAddress: string | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  location: LatLng;
  urgency: UrgencyLevel;
  requiredBy: Date;
  contactPhone: string;
  prescriptionFileKey: string | null;
  status: RequestStatus;
  escalationTier: number;
  lastEscalatedAt: Date | null;
  fulfilledAt: Date | null;
  expiredAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  chatArchivedAt: Date | null;
  idempotencyKey: string | null;
  createdAt: Date;
  responses: RequestResponseRecord[];
}

export interface CreateBloodRequestData {
  requesterId: number;
  patientName: string;
  patientAge: number | null;
  patientGender: Gender | null;
  medicalCondition: string | null;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  allowCompatible: boolean;
  hospitalName: string;
  bloodBankId: number | null;
  hospitalAddress: string | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  location: LatLng;
  urgency: UrgencyLevel;
  requiredBy: Date;
  contactPhone: string;
  prescriptionFileKey: string | null;
  idempotencyKey: string | null;
}

export interface RequestListFilter {
  bloodGroup?: BloodGroup;
  component?: BloodComponent;
  divisionId?: number;
  districtId?: number;
  urgency?: UrgencyLevel;
  status?: RequestStatus;
  page: number;
  pageSize: number;
}

export interface RequestRepository {
  findById(id: number): Promise<BloodRequestRecord | null>;
  findByUuid(uuid: string): Promise<BloodRequestRecord | null>;
  findByIdempotencyKey(key: string): Promise<BloodRequestRecord | null>;
  create(data: CreateBloodRequestData): Promise<BloodRequestRecord>;
  list(filter: RequestListFilter): Promise<{ items: BloodRequestRecord[]; total: number }>;
  updateRequest(
    id: number,
    fields: Partial<{
      status: RequestStatus;
      unitsFulfilled: number;
      escalationTier: number;
      lastEscalatedAt: Date | null;
      fulfilledAt: Date | null;
      cancelledAt: Date | null;
      cancellationReason: string | null;
      chatArchivedAt: Date | null;
    }>,
  ): Promise<BloodRequestRecord>;
  findResponseByRequestAndDonor(
    requestId: number,
    donorId: number,
  ): Promise<RequestResponseRecord | null>;
  findResponseById(responseId: number): Promise<RequestResponseRecord | null>;
  upsertResponse(data: {
    requestId: number;
    donorId: number;
    status: ResponseStatus;
    source: ResponseSource;
    respondedAt: Date | null;
    etaMinutes: number | null;
    etaUpdatedAt: Date | null;
    contactRevealedAt: Date | null;
    declineReason: string | null;
  }): Promise<RequestResponseRecord>;
  updateResponse(
    responseId: number,
    fields: Partial<{
      status: ResponseStatus;
      etaMinutes: number | null;
      etaUpdatedAt: Date | null;
      arrivedAt: Date | null;
      donatedAt: Date | null;
    }>,
  ): Promise<RequestResponseRecord>;
}

function mapResponse(row: RequestResponse & { donor?: User }): RequestResponseRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    requestId: plain.requestId,
    donorId: plain.donorId,
    donorUuid: row.donor?.uuid ?? '',
    donorName: row.donor?.fullName ?? '',
    donorPhone: row.donor?.phone ?? '',
    status: plain.status,
    source: plain.source,
    distanceKm: plain.distanceKm,
    notifiedAt: plain.notifiedAt,
    respondedAt: plain.respondedAt,
    etaMinutes: plain.etaMinutes,
    etaUpdatedAt: plain.etaUpdatedAt,
    arrivedAt: plain.arrivedAt,
    donatedAt: plain.donatedAt,
    contactRevealedAt: plain.contactRevealedAt,
    declineReason: plain.declineReason,
    createdAt: plain.createdAt,
  };
}

function mapRequest(row: BloodRequest): BloodRequestRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    uuid: plain.uuid,
    requesterId: plain.requesterId,
    patientName: plain.patientName,
    patientAge: plain.patientAge,
    patientGender: plain.patientGender,
    medicalCondition: plain.medicalCondition,
    bloodGroup: plain.bloodGroup,
    component: plain.component,
    unitsRequired: plain.unitsRequired,
    unitsFulfilled: plain.unitsFulfilled,
    allowCompatible: plain.allowCompatible,
    hospitalName: plain.hospitalName,
    bloodBankId: plain.bloodBankId,
    hospitalAddress: plain.hospitalAddress,
    divisionId: plain.divisionId,
    districtId: plain.districtId,
    upazilaId: plain.upazilaId,
    location: fromPoint(plain.location),
    urgency: plain.urgency,
    requiredBy: plain.requiredBy,
    contactPhone: plain.contactPhone,
    prescriptionFileKey: plain.prescriptionFileKey,
    status: plain.status,
    escalationTier: plain.escalationTier,
    lastEscalatedAt: plain.lastEscalatedAt,
    fulfilledAt: plain.fulfilledAt,
    expiredAt: plain.expiredAt,
    cancelledAt: plain.cancelledAt,
    cancellationReason: plain.cancellationReason,
    chatArchivedAt: plain.chatArchivedAt,
    idempotencyKey: plain.idempotencyKey,
    createdAt: plain.createdAt,
    responses: (row.responses ?? []).map((r) => mapResponse(r as RequestResponse & { donor?: User })),
  };
}

const RESPONSE_INCLUDE = [
  {
    model: RequestResponse,
    as: 'responses',
    include: [{ model: User, as: 'donor', attributes: ['id', 'uuid', 'fullName', 'phone'] }],
  },
];

export class SequelizeRequestRepository implements RequestRepository {
  async findById(id: number): Promise<BloodRequestRecord | null> {
    const row = await BloodRequest.findByPk(id, { include: RESPONSE_INCLUDE });
    return row ? mapRequest(row) : null;
  }

  async findByUuid(uuid: string): Promise<BloodRequestRecord | null> {
    const row = await BloodRequest.findOne({ where: { uuid }, include: RESPONSE_INCLUDE });
    return row ? mapRequest(row) : null;
  }

  async findByIdempotencyKey(key: string): Promise<BloodRequestRecord | null> {
    const row = await BloodRequest.findOne({
      where: { idempotencyKey: key },
      include: RESPONSE_INCLUDE,
    });
    return row ? mapRequest(row) : null;
  }

  async create(data: CreateBloodRequestData): Promise<BloodRequestRecord> {
    const row = await BloodRequest.create({
      requesterId: data.requesterId,
      patientName: data.patientName,
      patientAge: data.patientAge,
      patientGender: data.patientGender,
      medicalCondition: data.medicalCondition,
      bloodGroup: data.bloodGroup,
      component: data.component,
      unitsRequired: data.unitsRequired,
      allowCompatible: data.allowCompatible,
      hospitalName: data.hospitalName,
      bloodBankId: data.bloodBankId,
      hospitalAddress: data.hospitalAddress,
      divisionId: data.divisionId,
      districtId: data.districtId,
      upazilaId: data.upazilaId,
      location: toPoint(data.location),
      urgency: data.urgency,
      requiredBy: data.requiredBy,
      contactPhone: data.contactPhone,
      prescriptionFileKey: data.prescriptionFileKey,
      lastEscalatedAt: null,
      fulfilledAt: null,
      expiredAt: null,
      cancelledAt: null,
      cancellationReason: null,
      chatArchivedAt: null,
      idempotencyKey: data.idempotencyKey,
      deletedAt: null,
    });
    return (await this.findById(row.id))!;
  }

  async list(filter: RequestListFilter): Promise<{ items: BloodRequestRecord[]; total: number }> {
    const where: WhereOptions = {};
    if (filter.bloodGroup) where.bloodGroup = filter.bloodGroup;
    if (filter.component) where.component = filter.component;
    if (filter.divisionId) where.divisionId = filter.divisionId;
    if (filter.districtId) where.districtId = filter.districtId;
    if (filter.urgency) where.urgency = filter.urgency;
    if (filter.status) {
      where.status = filter.status;
    } else {
      where.status = { [Op.in]: ['open', 'donor_assigned'] };
    }

    const { rows, count } = await BloodRequest.findAndCountAll({
      where,
      include: RESPONSE_INCLUDE,
      order: [
        ['urgency', 'ASC'],
        ['createdAt', 'DESC'],
      ],
      limit: filter.pageSize,
      offset: (filter.page - 1) * filter.pageSize,
      distinct: true,
    });

    return { items: rows.map(mapRequest), total: count };
  }

  async updateRequest(
    id: number,
    fields: Partial<{
      status: RequestStatus;
      unitsFulfilled: number;
      escalationTier: number;
      lastEscalatedAt: Date | null;
      fulfilledAt: Date | null;
      cancelledAt: Date | null;
      cancellationReason: string | null;
      chatArchivedAt: Date | null;
    }>,
  ): Promise<BloodRequestRecord> {
    await BloodRequest.update(fields, { where: { id } });
    return (await this.findById(id))!;
  }

  async findResponseByRequestAndDonor(
    requestId: number,
    donorId: number,
  ): Promise<RequestResponseRecord | null> {
    const row = await RequestResponse.findOne({
      where: { requestId, donorId },
      include: [{ model: User, as: 'donor', attributes: ['id', 'uuid', 'fullName', 'phone'] }],
    });
    return row ? mapResponse(row as RequestResponse & { donor?: User }) : null;
  }

  async findResponseById(responseId: number): Promise<RequestResponseRecord | null> {
    const row = await RequestResponse.findByPk(responseId, {
      include: [{ model: User, as: 'donor', attributes: ['id', 'uuid', 'fullName', 'phone'] }],
    });
    return row ? mapResponse(row as RequestResponse & { donor?: User }) : null;
  }

  async upsertResponse(data: {
    requestId: number;
    donorId: number;
    status: ResponseStatus;
    source: ResponseSource;
    respondedAt: Date | null;
    etaMinutes: number | null;
    etaUpdatedAt: Date | null;
    contactRevealedAt: Date | null;
    declineReason: string | null;
  }): Promise<RequestResponseRecord> {
    const existing = await RequestResponse.findOne({
      where: { requestId: data.requestId, donorId: data.donorId },
    });

    let id: number;
    if (existing) {
      await existing.update({
        status: data.status,
        respondedAt: data.respondedAt,
        etaMinutes: data.etaMinutes,
        etaUpdatedAt: data.etaUpdatedAt,
        contactRevealedAt: data.contactRevealedAt,
        declineReason: data.declineReason,
      });
      id = existing.id;
    } else {
      const created = await RequestResponse.create({
        requestId: data.requestId,
        donorId: data.donorId,
        status: data.status,
        source: data.source,
        distanceKm: null,
        notifiedAt: null,
        respondedAt: data.respondedAt,
        etaMinutes: data.etaMinutes,
        etaUpdatedAt: data.etaUpdatedAt,
        arrivedAt: null,
        donatedAt: null,
        contactRevealedAt: data.contactRevealedAt,
        declineReason: data.declineReason,
      });
      id = created.id;
    }

    return (await this.findResponseById(id))!;
  }

  async updateResponse(
    responseId: number,
    fields: Partial<{
      status: ResponseStatus;
      etaMinutes: number | null;
      etaUpdatedAt: Date | null;
      arrivedAt: Date | null;
      donatedAt: Date | null;
    }>,
  ): Promise<RequestResponseRecord> {
    await RequestResponse.update(fields, { where: { id: responseId } });
    return (await this.findResponseById(responseId))!;
  }
}
