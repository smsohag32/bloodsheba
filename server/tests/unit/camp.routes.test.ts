import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { CampController } from '../../src/modules/camps/camp.controller.js';
import type {
  BloodCampRecord,
  CampRegistrationRecord,
  CampRepository,
} from '../../src/modules/camps/camp.repository.js';
import { createCampRouter } from '../../src/modules/camps/camp.routes.js';
import { CampService } from '../../src/modules/camps/camp.service.js';

class InMemoryCampRepo implements CampRepository {
  camps: BloodCampRecord[] = [];
  registrations: CampRegistrationRecord[] = [];
  private campSeq = 1;
  private regSeq = 1;

  async findByUuid(uuid: string) {
    return this.camps.find((c) => c.uuid === uuid) ?? null;
  }
  async listPublic() {
    return this.camps.filter((c) => c.status === 'published' || c.status === 'ongoing');
  }
  async create(data: Omit<BloodCampRecord, 'id' | 'uuid' | 'status'>) {
    const camp: BloodCampRecord = {
      id: this.campSeq++,
      uuid: randomUUID(),
      status: 'draft',
      ...data,
    };
    this.camps.push(camp);
    return camp;
  }
  async updateStatus(id: number, status: BloodCampRecord['status']) {
    const camp = this.camps.find((c) => c.id === id)!;
    camp.status = status;
    return camp;
  }
  async findRegistration(campId: number, userId: number) {
    return this.registrations.find((r) => r.campId === campId && r.userId === userId) ?? null;
  }
  async findRegistrationByToken(token: string) {
    return this.registrations.find((r) => r.checkinToken === token) ?? null;
  }
  async createRegistration(campId: number, userId: number) {
    const rec: CampRegistrationRecord = {
      id: this.regSeq++,
      campId,
      userId,
      fullName: `Donor ${userId}`,
      phone: `+88017123456${String(userId).padStart(2, '0')}`,
      status: 'registered',
      checkinToken: randomUUID(),
      checkedInAt: null,
      checkedInById: null,
      createdAt: new Date(),
    };
    this.registrations.push(rec);
    return rec;
  }
  async markCheckedIn(registrationId: number, checkedInById: number, at: Date) {
    const rec = this.registrations.find((r) => r.id === registrationId)!;
    rec.status = 'checked_in';
    rec.checkedInById = checkedInById;
    rec.checkedInAt = at;
    return rec;
  }
  async listRegistrations(campId: number) {
    return this.registrations.filter((r) => r.campId === campId);
  }
}

describe('/api/v1/camps campaign & QR check-in endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'camp-routes-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  it('publishes a camp, registers a donor with QR code, and checks them in by token', async () => {
    const repo = new InMemoryCampRepo();
    const service = new CampService(repo, async (userId, orgId) => {
      if (userId === 1 && orgId === 10) return 'admin';
      if (userId === 2 && orgId === 10) return 'coordinator';
      return null;
    });
    const controller = new CampController(service);
    const auth = createAuthMiddleware(tokenService);
    const campRouter = createCampRouter({ controller, authenticate: auth.authenticate });
    const app = createApp({ campRouter });

    const adminToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'user' });
    const coordToken = tokenService.signAccessToken({ sub: 'u-2', uid: 2, role: 'user' });
    const donorToken = tokenService.signAccessToken({ sub: 'u-3', uid: 3, role: 'user' });

    const created = await request(app)
      .post('/api/v1/camps')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        organizationId: 10,
        title: 'TSC Autumn Blood Drive',
        venueName: 'DU TSC Auditorium',
        divisionId: 1,
        districtId: 1,
        lat: 23.733,
        lng: 90.395,
        startsAt: new Date(Date.now() + 86400_000).toISOString(),
        endsAt: new Date(Date.now() + 90000_000).toISOString(),
        targetDonors: 150,
      });
    expect(created.status).toBe(201);
    const uuid = created.body.data.camp.uuid as string;

    // Publish camp
    const published = await request(app)
      .patch(`/api/v1/camps/${uuid}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'published' });
    expect(published.status).toBe(200);

    // Donor registers -> receives opaque checkinToken + QR data URL
    const reg = await request(app)
      .post(`/api/v1/camps/${uuid}/register`)
      .set('Authorization', `Bearer ${donorToken}`);
    expect(reg.status).toBe(201);
    expect(reg.body.data.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    const token = reg.body.data.registration.checkinToken as string;

    // Coordinator checks donor in
    const checkin = await request(app)
      .post(`/api/v1/camps/${uuid}/checkin`)
      .set('Authorization', `Bearer ${coordToken}`)
      .send({ checkinToken: token });
    expect(checkin.status).toBe(200);
    expect(checkin.body.data.attendee.status).toBe('checked_in');

    // Duplicate check-in is rejected
    const duplicate = await request(app)
      .post(`/api/v1/camps/${uuid}/checkin`)
      .set('Authorization', `Bearer ${coordToken}`)
      .send({ checkinToken: token });
    expect(duplicate.status).toBe(409);

    // Attendance summary reflects 1 registered, 1 checked in
    const attendance = await request(app)
      .get(`/api/v1/camps/${uuid}/attendance`)
      .set('Authorization', `Bearer ${coordToken}`);
    expect(attendance.status).toBe(200);
    expect(attendance.body.data.summary).toEqual({
      totalRegistered: 1,
      checkedIn: 1,
      donated: 0,
    });
  });
});
