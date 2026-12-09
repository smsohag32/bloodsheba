import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { DonationController } from '../../src/modules/donors/donation.controller.js';
import type {
  CreateDonationData,
  DonationLogRecord,
  DonationRepository,
} from '../../src/modules/donors/donation.repository.js';
import { createDonationRouter } from '../../src/modules/donors/donation.routes.js';
import { DonationService, type CooldownScheduler } from '../../src/modules/donors/donation.service.js';
import type {
  DonorProfileRecord,
  DonorRepository,
  DonorSearchFilter,
  DonorSearchPage,
  DonorUpsertData,
} from '../../src/modules/donors/donor.repository.js';

class MemoryDonationRepo implements DonationRepository {
  rows: DonationLogRecord[] = [];
  private seq = 1;

  async create(data: CreateDonationData): Promise<DonationLogRecord> {
    const rec: DonationLogRecord = {
      id: this.seq++,
      uuid: randomUUID(),
      verificationStatus: 'pending',
      verifiedById: null,
      verifiedAt: null,
      nextEligibleAt: null,
      createdAt: new Date(),
      ...data,
    };
    this.rows.push(rec);
    return rec;
  }

  async findById(id: number): Promise<DonationLogRecord | null> {
    return this.rows.find((r) => r.id === id) ?? null;
  }

  async listByDonorId(donorId: number): Promise<DonationLogRecord[]> {
    return this.rows.filter((r) => r.donorId === donorId);
  }

  async updateVerification(
    id: number,
    fields: Pick<
      DonationLogRecord,
      'verificationStatus' | 'verifiedById' | 'verifiedAt' | 'nextEligibleAt'
    >,
  ): Promise<DonationLogRecord> {
    const row = this.rows.find((r) => r.id === id)!;
    Object.assign(row, fields);
    return row;
  }
}

class StubDonorRepo implements DonorRepository {
  profile: DonorProfileRecord = {
    id: 1,
    userId: 10,
    userUuid: 'uuid-10',
    fullName: 'Donor Ten',
    phone: '+8801712345610',
    phoneVerifiedAt: new Date(),
    idVerifiedAt: null,
    bloodGroup: 'O+',
    gender: 'male',
    dateOfBirth: '1996-01-01',
    weightKg: 70,
    divisionId: 1,
    districtId: 1,
    upazilaId: null,
    addressLine: null,
    location: { lat: 23.73, lng: 90.4 },
    isAvailable: true,
    eligibilityStatus: 'eligible',
    lastDonatedAt: null,
    nextEligibleAt: null,
    deferralReason: null,
    deferralUntil: null,
    totalDonations: 2,
    showOnMap: true,
    allowEmergencySms: true,
    regularDonorVerifiedAt: null,
  };

  async findByUserId(userId: number): Promise<DonorProfileRecord | null> {
    return userId === 10 ? this.profile : null;
  }
  async upsert(_data: DonorUpsertData): Promise<DonorProfileRecord> {
    return this.profile;
  }
  async updateFields(userId: number, fields: Partial<DonorProfileRecord>): Promise<DonorProfileRecord | null> {
    if (userId !== 10) return null;
    Object.assign(this.profile, fields);
    return this.profile;
  }
  async search(_filter: DonorSearchFilter): Promise<DonorSearchPage> {
    return { items: [], total: 0 };
  }
  async reactivateExpiredCooldowns(): Promise<number> {
    return 0;
  }
}

describe('/api/v1/donations endpoints', () => {
  it('logs a donation, activates cooldown on verification, and schedules reactivation', async () => {
    const tokenService = new TokenService({
      accessSecret: 'donation-test-secret-with-at-least-32-chars',
      accessTtlSeconds: 600,
      refreshTtlDays: 7,
    });
    const scheduled: Array<{ donorUserId: number; eligibleAt: Date }> = [];
    const scheduler: CooldownScheduler = {
      async scheduleReactivation(donorUserId, eligibleAt) {
        scheduled.push({ donorUserId, eligibleAt });
      },
    };

    const donorRepo = new StubDonorRepo();
    const donationRepo = new MemoryDonationRepo();
    const service = new DonationService(donationRepo, donorRepo, undefined, scheduler);
    const controller = new DonationController(service);
    const auth = createAuthMiddleware(tokenService);

    const donationRouter = createDonationRouter({
      controller,
      authenticate: auth.authenticate,
      requireVerifier: auth.requirePermission('moderation:verify_users'),
    });
    const app = createApp({ donationRouter });

    const donorToken = tokenService.signAccessToken({ sub: 'uuid-10', uid: 10, role: 'user' });
    const modToken = tokenService.signAccessToken({ sub: 'uuid-2', uid: 2, role: 'moderator' });

    const logRes = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        bloodGroup: 'O+',
        component: 'whole_blood',
        donatedAt: new Date().toISOString(),
        locationName: 'Dhaka Medical College',
      });
    expect(logRes.status).toBe(201);
    const donationId = logRes.body.data.donation.id as number;

    // Regular user cannot verify
    const forbidden = await request(app)
      .post(`/api/v1/donations/${donationId}/verify`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ decision: 'verified' });
    expect(forbidden.status).toBe(403);

    // Moderator verifies -> activates 90-day cooldown + schedules reactivation
    const verified = await request(app)
      .post(`/api/v1/donations/${donationId}/verify`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ decision: 'verified' });
    expect(verified.status).toBe(200);
    expect(verified.body.data.donation.verificationStatus).toBe('verified');
    expect(donorRepo.profile.eligibilityStatus).toBe('cooldown');
    expect(donorRepo.profile.totalDonations).toBe(3);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]?.donorUserId).toBe(10);
  });
});
