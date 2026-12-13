import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { RequestController } from '../../src/modules/requests/request.controller.js';
import type {
  BloodRequestRecord,
  CreateBloodRequestData,
  RequestListFilter,
  RequestRepository,
  RequestResponseRecord,
} from '../../src/modules/requests/request.repository.js';
import { createRequestRouter } from '../../src/modules/requests/request.routes.js';
import {
  RequestService,
  type EscalationScheduler,
  type RequestRealtimeEmitter,
} from '../../src/modules/requests/request.service.js';

class InMemoryRequestRepository implements RequestRepository {
  requests: BloodRequestRecord[] = [];
  responses: RequestResponseRecord[] = [];
  private reqSeq = 1;
  private resSeq = 1;

  private hydrate(req: BloodRequestRecord): BloodRequestRecord {
    return {
      ...req,
      responses: this.responses.filter((r) => r.requestId === req.id),
    };
  }

  async findById(id: number): Promise<BloodRequestRecord | null> {
    const found = this.requests.find((r) => r.id === id);
    return found ? this.hydrate(found) : null;
  }

  async findByUuid(uuid: string): Promise<BloodRequestRecord | null> {
    const found = this.requests.find((r) => r.uuid === uuid);
    return found ? this.hydrate(found) : null;
  }

  async findByIdempotencyKey(key: string): Promise<BloodRequestRecord | null> {
    const found = this.requests.find((r) => r.idempotencyKey === key);
    return found ? this.hydrate(found) : null;
  }

  async create(data: CreateBloodRequestData): Promise<BloodRequestRecord> {
    const created: BloodRequestRecord = {
      id: this.reqSeq++,
      uuid: randomUUID(),
      unitsFulfilled: 0,
      status: 'open',
      escalationTier: 0,
      lastEscalatedAt: null,
      fulfilledAt: null,
      expiredAt: null,
      cancelledAt: null,
      cancellationReason: null,
      chatArchivedAt: null,
      createdAt: new Date(),
      responses: [],
      ...data,
    };
    this.requests.push(created);
    return this.hydrate(created);
  }

  async list(filter: RequestListFilter): Promise<{ items: BloodRequestRecord[]; total: number }> {
    const filtered = this.requests.filter((r) => {
      if (filter.bloodGroup && r.bloodGroup !== filter.bloodGroup) return false;
      if (filter.districtId && r.districtId !== filter.districtId) return false;
      if (filter.status && r.status !== filter.status) return false;
      return true;
    });
    const offset = (filter.page - 1) * filter.pageSize;
    return {
      items: filtered.slice(offset, offset + filter.pageSize).map((r) => this.hydrate(r)),
      total: filtered.length,
    };
  }

  async updateRequest(id: number, fields: Partial<BloodRequestRecord>): Promise<BloodRequestRecord> {
    const found = this.requests.find((r) => r.id === id)!;
    Object.assign(found, fields);
    return this.hydrate(found);
  }

  async findResponseByRequestAndDonor(
    requestId: number,
    donorId: number,
  ): Promise<RequestResponseRecord | null> {
    return this.responses.find((r) => r.requestId === requestId && r.donorId === donorId) ?? null;
  }

  async findResponseById(responseId: number): Promise<RequestResponseRecord | null> {
    return this.responses.find((r) => r.id === responseId) ?? null;
  }

  async upsertResponse(data: {
    requestId: number;
    donorId: number;
    status: RequestResponseRecord['status'];
    source: RequestResponseRecord['source'];
    respondedAt: Date | null;
    etaMinutes: number | null;
    etaUpdatedAt: Date | null;
    contactRevealedAt: Date | null;
    declineReason: string | null;
  }): Promise<RequestResponseRecord> {
    const existing = this.responses.find(
      (r) => r.requestId === data.requestId && r.donorId === data.donorId,
    );
    if (existing) {
      Object.assign(existing, data);
      return existing;
    }
    const created: RequestResponseRecord = {
      id: this.resSeq++,
      donorUuid: `donor-uuid-${data.donorId}`,
      donorName: `Donor ${data.donorId}`,
      donorPhone: `+88018123456${String(data.donorId).padStart(2, '0')}`,
      distanceKm: 2.4,
      notifiedAt: null,
      arrivedAt: null,
      donatedAt: null,
      createdAt: new Date(),
      ...data,
    };
    this.responses.push(created);
    return created;
  }

  async updateResponse(
    responseId: number,
    fields: Partial<RequestResponseRecord>,
  ): Promise<RequestResponseRecord> {
    const found = this.responses.find((r) => r.id === responseId)!;
    Object.assign(found, fields);
    return found;
  }
}

describe('/api/v1/requests emergency SOS endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'requests-routes-test-secret-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  function setup() {
    const repo = new InMemoryRequestRepository();
    const scheduledIds: number[] = [];
    const realtimeEvents: Array<{ uuid: string; payload: Record<string, unknown> }> = [];

    const scheduler: EscalationScheduler = {
      async scheduleRequestEscalations(requestId) {
        scheduledIds.push(requestId);
      },
    };
    const realtime: RequestRealtimeEmitter = {
      emitRequestUpdated(uuid, payload) {
        realtimeEvents.push({ uuid, payload });
      },
    };

    const service = new RequestService(repo, scheduler, realtime);
    const controller = new RequestController(service);
    const auth = createAuthMiddleware(tokenService);
    const requestRouter = createRequestRouter({
      controller,
      authenticate: auth.authenticate,
      optionalAuth: auth.optionalAuth,
    });
    const app = createApp({ requestRouter });
    return { app, repo, scheduledIds, realtimeEvents };
  }

  it('creates an SOS request idempotently, masks contact publicly, and reveals after donor acceptance', async () => {
    const { app, scheduledIds } = setup();
    const requesterToken = tokenService.signAccessToken({ sub: 'req-1', uid: 1, role: 'user' });
    const donorToken = tokenService.signAccessToken({ sub: 'don-2', uid: 2, role: 'user' });

    const payload = {
      patientName: 'Abdul Karim',
      bloodGroup: 'O-',
      component: 'whole_blood',
      unitsRequired: 1,
      hospitalName: 'Dhaka Medical College Hospital',
      divisionId: 1,
      districtId: 1,
      lat: 23.7259,
      lng: 90.3976,
      urgency: 'critical',
      requiredBy: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      contactPhone: '01712345678',
      idempotencyKey: 'sos-idem-key-1234',
    };

    const created = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send(payload);
    expect(created.status).toBe(201);
    expect(scheduledIds).toEqual([1]);
    const uuid = created.body.data.request.uuid as string;

    // Duplicate idempotency key returns same request without re-scheduling
    const retry = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send(payload);
    expect(retry.status).toBe(201);
    expect(retry.body.data.request.uuid).toBe(uuid);
    expect(scheduledIds).toEqual([1]);

    // Unauthenticated viewer sees masked phone
    const publicView = await request(app).get(`/api/v1/requests/${uuid}`);
    expect(publicView.status).toBe(200);
    expect(publicView.body.data.request.contactRevealed).toBe(false);
    expect(publicView.body.data.request.contactPhone).toContain('****');

    // Donor accepts -> contact phone is revealed to accepted donor
    const accept = await request(app)
      .post(`/api/v1/requests/${uuid}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ action: 'accept', etaMinutes: 25 });
    expect(accept.status).toBe(200);
    const responseId = accept.body.data.response.id as number;

    const donorView = await request(app)
      .get(`/api/v1/requests/${uuid}`)
      .set('Authorization', `Bearer ${donorToken}`);
    expect(donorView.body.data.request.contactRevealed).toBe(true);
    expect(donorView.body.data.request.contactPhone).toBe('+8801712345678');

    // Donor updates status: on_the_way -> at_hospital
    const onTheWay = await request(app)
      .patch(`/api/v1/requests/${uuid}/responses/${responseId}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ status: 'on_the_way', etaMinutes: 15 });
    expect(onTheWay.status).toBe(200);

    const arrived = await request(app)
      .patch(`/api/v1/requests/${uuid}/responses/${responseId}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ status: 'at_hospital' });
    expect(arrived.status).toBe(200);

    // Donor cannot self-confirm donated; only requester can
    const donorConfirm = await request(app)
      .patch(`/api/v1/requests/${uuid}/responses/${responseId}`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ status: 'donated' });
    expect(donorConfirm.status).toBe(403);

    // Requester confirms donated -> request auto-fulfills (1/1 units)
    const donated = await request(app)
      .patch(`/api/v1/requests/${uuid}/responses/${responseId}`)
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({ status: 'donated' });
    expect(donated.status).toBe(200);

    const finalView = await request(app)
      .get(`/api/v1/requests/${uuid}`)
      .set('Authorization', `Bearer ${requesterToken}`);
    expect(finalView.body.data.request.status).toBe('fulfilled');
    expect(finalView.body.data.request.unitsFulfilled).toBe(1);
  });
});
