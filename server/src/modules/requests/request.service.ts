import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors.js';
import { maskPhone } from '../../common/phone.js';
import type { ResponseStatus } from '../../shared/domain.js';
import type {
  BloodRequestRecord,
  RequestRepository,
  RequestResponseRecord,
} from './request.repository.js';
import type {
  CreateBloodRequestInput,
  ListRequestsQuery,
  RespondToRequestInput,
  UpdateResponseStatusInput,
} from './request.schema.js';

export interface EscalationScheduler {
  scheduleRequestEscalations(requestId: number): Promise<void>;
}

export interface RequestRealtimeEmitter {
  emitRequestUpdated(requestUuid: string, payload: Record<string, unknown>): void;
}

const noopEscalationScheduler: EscalationScheduler = {
  async scheduleRequestEscalations() {},
};

const noopRealtimeEmitter: RequestRealtimeEmitter = {
  emitRequestUpdated() {},
};

const ACTIVE_ACCEPTED_STATUSES = new Set<ResponseStatus>([
  'accepted',
  'on_the_way',
  'at_hospital',
  'donated',
]);

const VALID_TRANSITIONS: Record<ResponseStatus, readonly ResponseStatus[]> = {
  notified: ['accepted', 'declined'],
  accepted: ['on_the_way', 'at_hospital', 'donated', 'cancelled', 'no_show'],
  on_the_way: ['at_hospital', 'donated', 'cancelled', 'no_show'],
  at_hospital: ['donated', 'cancelled', 'no_show'],
  declined: [],
  donated: [],
  cancelled: [],
  no_show: [],
};

export interface SanitizedResponseView {
  id: number;
  donorUuid: string;
  donorName: string;
  contactPhone: string;
  contactRevealed: boolean;
  status: ResponseStatus;
  etaMinutes: number | null;
  distanceKm: number | null;
  respondedAt: Date | null;
  arrivedAt: Date | null;
  donatedAt: Date | null;
}

export interface SanitizedRequestView {
  uuid: string;
  patientName: string;
  patientAge: number | null;
  patientGender: BloodRequestRecord['patientGender'];
  medicalCondition: string | null;
  bloodGroup: BloodRequestRecord['bloodGroup'];
  component: BloodRequestRecord['component'];
  unitsRequired: number;
  unitsFulfilled: number;
  allowCompatible: boolean;
  hospitalName: string;
  hospitalAddress: string | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  location: BloodRequestRecord['location'];
  urgency: BloodRequestRecord['urgency'];
  requiredBy: Date;
  contactPhone: string;
  contactRevealed: boolean;
  status: BloodRequestRecord['status'];
  escalationTier: number;
  createdAt: Date;
  responses?: SanitizedResponseView[];
}

function sanitizeResponse(
  response: RequestResponseRecord,
  canSeeDonorPhone: boolean,
): SanitizedResponseView {
  const revealed = canSeeDonorPhone && ACTIVE_ACCEPTED_STATUSES.has(response.status);
  return {
    id: response.id,
    donorUuid: response.donorUuid,
    donorName: response.donorName,
    contactPhone: revealed ? response.donorPhone : maskPhone(response.donorPhone),
    contactRevealed: revealed,
    status: response.status,
    etaMinutes: response.etaMinutes,
    distanceKm: response.distanceKm,
    respondedAt: response.respondedAt,
    arrivedAt: response.arrivedAt,
    donatedAt: response.donatedAt,
  };
}

function sanitizeRequest(
  req: BloodRequestRecord,
  viewerId: number | null,
  includeResponses: boolean,
): SanitizedRequestView {
  const isRequester = viewerId !== null && viewerId === req.requesterId;
  const isAcceptedDonor =
    viewerId !== null &&
    req.responses.some((r) => r.donorId === viewerId && ACTIVE_ACCEPTED_STATUSES.has(r.status));
  const revealRequesterContact = isRequester || isAcceptedDonor;

  const base: SanitizedRequestView = {
    uuid: req.uuid,
    patientName: req.patientName,
    patientAge: req.patientAge,
    patientGender: req.patientGender,
    medicalCondition: req.medicalCondition,
    bloodGroup: req.bloodGroup,
    component: req.component,
    unitsRequired: req.unitsRequired,
    unitsFulfilled: req.unitsFulfilled,
    allowCompatible: req.allowCompatible,
    hospitalName: req.hospitalName,
    hospitalAddress: req.hospitalAddress,
    divisionId: req.divisionId,
    districtId: req.districtId,
    upazilaId: req.upazilaId,
    location: req.location,
    urgency: req.urgency,
    requiredBy: req.requiredBy,
    contactPhone: revealRequesterContact ? req.contactPhone : maskPhone(req.contactPhone),
    contactRevealed: revealRequesterContact,
    status: req.status,
    escalationTier: req.escalationTier,
    createdAt: req.createdAt,
  };

  if (includeResponses) {
    const visibleResponses = isRequester
      ? req.responses
      : req.responses.filter((r) => viewerId !== null && r.donorId === viewerId);

    base.responses = visibleResponses.map((r) =>
      sanitizeResponse(r, isRequester || r.donorId === viewerId),
    );
  }

  return base;
}

export class RequestService {
  constructor(
    private readonly repo: RequestRepository,
    private readonly escalationScheduler: EscalationScheduler = noopEscalationScheduler,
    private readonly realtime: RequestRealtimeEmitter = noopRealtimeEmitter,
  ) {}

  async createRequest(
    requesterId: number,
    input: CreateBloodRequestInput,
  ): Promise<SanitizedRequestView> {
    if (input.idempotencyKey) {
      const existing = await this.repo.findByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        return sanitizeRequest(existing, requesterId, true);
      }
    }

    const created = await this.repo.create({
      requesterId,
      patientName: input.patientName,
      patientAge: input.patientAge ?? null,
      patientGender: input.patientGender ?? null,
      medicalCondition: input.medicalCondition ?? null,
      bloodGroup: input.bloodGroup,
      component: input.component,
      unitsRequired: input.unitsRequired,
      allowCompatible: input.allowCompatible,
      hospitalName: input.hospitalName,
      bloodBankId: input.bloodBankId ?? null,
      hospitalAddress: input.hospitalAddress ?? null,
      divisionId: input.divisionId,
      districtId: input.districtId,
      upazilaId: input.upazilaId ?? null,
      location: { lat: input.lat, lng: input.lng },
      urgency: input.urgency,
      requiredBy: input.requiredBy,
      contactPhone: input.contactPhone,
      prescriptionFileKey: input.prescriptionFileKey ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
    });

    await this.escalationScheduler.scheduleRequestEscalations(created.id);
    return sanitizeRequest(created, requesterId, true);
  }

  async listRequests(query: ListRequestsQuery, viewerId: number | null) {
    const page = await this.repo.list({
      bloodGroup: query.bloodGroup,
      component: query.component,
      divisionId: query.divisionId,
      districtId: query.districtId,
      urgency: query.urgency,
      status: query.status,
      page: query.page,
      pageSize: query.pageSize,
    });

    return {
      items: page.items.map((item) => sanitizeRequest(item, viewerId, false)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: page.total,
        totalPages: Math.max(1, Math.ceil(page.total / query.pageSize)),
      },
    };
  }

  async getRequestByUuid(uuid: string, viewerId: number | null): Promise<SanitizedRequestView> {
    const request = await this.repo.findByUuid(uuid);
    if (!request) {
      throw new NotFoundError('Blood request not found', 'REQUEST_NOT_FOUND');
    }
    return sanitizeRequest(request, viewerId, true);
  }

  async respondToRequest(
    uuid: string,
    donorId: number,
    input: RespondToRequestInput,
  ): Promise<SanitizedResponseView> {
    const req = await this.repo.findByUuid(uuid);
    if (!req) {
      throw new NotFoundError('Blood request not found', 'REQUEST_NOT_FOUND');
    }
    if (req.requesterId === donorId) {
      throw new BadRequestError('You cannot respond as a donor to your own request');
    }
    if (req.status === 'fulfilled' || req.status === 'cancelled' || req.status === 'expired') {
      throw new ConflictError('This blood request is no longer accepting responses', 'REQUEST_CLOSED');
    }

    const now = new Date();
    const nextStatus: ResponseStatus = input.action === 'accept' ? 'accepted' : 'declined';

    const saved = await this.repo.upsertResponse({
      requestId: req.id,
      donorId,
      status: nextStatus,
      source: 'self',
      respondedAt: now,
      etaMinutes: input.action === 'accept' ? (input.etaMinutes ?? null) : null,
      etaUpdatedAt: input.action === 'accept' && input.etaMinutes ? now : null,
      contactRevealedAt: input.action === 'accept' ? now : null,
      declineReason: input.action === 'decline' ? (input.declineReason ?? null) : null,
    });

    if (input.action === 'accept' && req.status === 'open') {
      await this.repo.updateRequest(req.id, { status: 'donor_assigned' });
    }

    this.realtime.emitRequestUpdated(req.uuid, {
      event: 'response_updated',
      responseId: saved.id,
      status: saved.status,
      etaMinutes: saved.etaMinutes,
    });

    return sanitizeResponse(saved, true);
  }

  async updateResponseStatus(
    uuid: string,
    responseId: number,
    actorId: number,
    input: UpdateResponseStatusInput,
  ): Promise<SanitizedResponseView> {
    const req = await this.repo.findByUuid(uuid);
    if (!req) {
      throw new NotFoundError('Blood request not found', 'REQUEST_NOT_FOUND');
    }
    const response = await this.repo.findResponseById(responseId);
    if (!response || response.requestId !== req.id) {
      throw new NotFoundError('Donor response not found', 'RESPONSE_NOT_FOUND');
    }

    const isRequester = req.requesterId === actorId;
    const isDonor = response.donorId === actorId;
    if (!isRequester && !isDonor) {
      throw new ForbiddenError('Only the requester or responding donor can update this status');
    }

    if (input.status === 'donated' || input.status === 'no_show') {
      if (!isRequester) {
        throw new ForbiddenError('Only the requester can confirm donation completion or no-show');
      }
    } else if (!isDonor) {
      throw new ForbiddenError('Only the responding donor can update travel or arrival status');
    }

    if (!VALID_TRANSITIONS[response.status].includes(input.status)) {
      throw new ConflictError(
        `Cannot transition response from ${response.status} to ${input.status}`,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const now = new Date();
    const updated = await this.repo.updateResponse(response.id, {
      status: input.status,
      ...(input.etaMinutes !== undefined ? { etaMinutes: input.etaMinutes, etaUpdatedAt: now } : {}),
      ...(input.status === 'at_hospital' ? { arrivedAt: now } : {}),
      ...(input.status === 'donated' ? { donatedAt: now } : {}),
    });

    if (input.status === 'donated') {
      const unitsFulfilled = req.unitsFulfilled + 1;
      const fulfilled = unitsFulfilled >= req.unitsRequired;
      await this.repo.updateRequest(req.id, {
        unitsFulfilled,
        ...(fulfilled ? { status: 'fulfilled', fulfilledAt: now, chatArchivedAt: now } : {}),
      });
    }

    this.realtime.emitRequestUpdated(req.uuid, {
      event: 'response_status_changed',
      responseId: updated.id,
      status: updated.status,
      etaMinutes: updated.etaMinutes,
    });

    return sanitizeResponse(updated, true);
  }

  async cancelRequest(
    uuid: string,
    requesterId: number,
    reason?: string,
  ): Promise<SanitizedRequestView> {
    const req = await this.repo.findByUuid(uuid);
    if (!req) {
      throw new NotFoundError('Blood request not found', 'REQUEST_NOT_FOUND');
    }
    if (req.requesterId !== requesterId) {
      throw new ForbiddenError('Only the requester can cancel this blood request');
    }
    if (req.status === 'fulfilled' || req.status === 'cancelled') {
      throw new ConflictError('Request is already closed', 'REQUEST_CLOSED');
    }

    const now = new Date();
    const updated = await this.repo.updateRequest(req.id, {
      status: 'cancelled',
      cancelledAt: now,
      cancellationReason: reason ?? null,
      chatArchivedAt: now,
    });

    this.realtime.emitRequestUpdated(req.uuid, {
      event: 'request_cancelled',
      status: 'cancelled',
    });

    return sanitizeRequest(updated, requesterId, true);
  }
}
