import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { haversineDistanceKm } from '../../src/database/geo.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { DonorController } from '../../src/modules/donors/donor.controller.js';
import type {
  DonorProfileRecord,
  DonorRepository,
  DonorSearchFilter,
  DonorSearchPage,
  DonorUpsertData,
} from '../../src/modules/donors/donor.repository.js';
import { createDonorRouter } from '../../src/modules/donors/donor.routes.js';
import { DonorService } from '../../src/modules/donors/donor.service.js';

class InMemoryDonorRepository implements DonorRepository {
  profiles: DonorProfileRecord[] = [];
  private seq = 1;

  async findByUserId(userId: number): Promise<DonorProfileRecord | null> {
    return this.profiles.find((p) => p.userId === userId) ?? null;
  }

  async upsert(data: DonorUpsertData): Promise<DonorProfileRecord> {
    const existing = this.profiles.find((p) => p.userId === data.userId);
    if (existing) {
      Object.assign(existing, data);
      return existing;
    }
    const created: DonorProfileRecord = {
      id: this.seq++,
      userUuid: `uuid-${data.userId}`,
      fullName: `Donor ${data.userId}`,
      phone: `+88017123456${String(data.userId).padStart(2, '0')}`,
      phoneVerifiedAt: new Date(),
      idVerifiedAt: null,
      lastDonatedAt: null,
      nextEligibleAt: null,
      deferralReason: null,
      deferralUntil: null,
      totalDonations: 0,
      regularDonorVerifiedAt: null,
      ...data,
    };
    this.profiles.push(created);
    return created;
  }

  async updateFields(
    userId: number,
    fields: Partial<DonorProfileRecord>,
  ): Promise<DonorProfileRecord | null> {
    const existing = this.profiles.find((p) => p.userId === userId);
    if (!existing) return null;
    Object.assign(existing, fields);
    return existing;
  }

  async search(filter: DonorSearchFilter): Promise<DonorSearchPage> {
    const items = this.profiles
      .filter((p) => {
        if (filter.bloodGroups && !filter.bloodGroups.includes(p.bloodGroup)) return false;
        if (filter.divisionId && p.divisionId !== filter.divisionId) return false;
        if (filter.districtId && p.districtId !== filter.districtId) return false;
        if (filter.availableOnly && !p.isAvailable) return false;
        if (filter.eligibleOnly && p.eligibilityStatus !== 'eligible') return false;
        return true;
      })
      .map((profile) => ({
        profile,
        distanceKm: filter.center ? haversineDistanceKm(filter.center, profile.location) : null,
      }))
      .filter((m) => filter.radiusKm === undefined || (m.distanceKm ?? Infinity) <= filter.radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

    const offset = (filter.page - 1) * filter.pageSize;
    return {
      items: items.slice(offset, offset + filter.pageSize),
      total: items.length,
    };
  }

  async reactivateExpiredCooldowns(): Promise<number> {
    return 0;
  }
}

describe('/api/v1/donors endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'donor-routes-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  function setup() {
    const repo = new InMemoryDonorRepository();
    const service = new DonorService(repo);
    const controller = new DonorController(service);
    const auth = createAuthMiddleware(tokenService);
    const donorRouter = createDonorRouter({ controller, authenticate: auth.authenticate });
    const app = createApp({ donorRouter });
    return { app, repo };
  }

  it('creates donor profile, searches by radius + compatibility, and protects private fields', async () => {
    const { app } = setup();
    const donor1Token = tokenService.signAccessToken({ sub: 'uuid-1', uid: 1, role: 'user' });
    const donor2Token = tokenService.signAccessToken({ sub: 'uuid-2', uid: 2, role: 'user' });

    // Donor 1: O- near Dhaka Medical College
    const put1 = await request(app)
      .put('/api/v1/donors/me')
      .set('Authorization', `Bearer ${donor1Token}`)
      .send({
        bloodGroup: 'O-',
        divisionId: 1,
        districtId: 1,
        addressLine: 'House 12, Secret Lane',
        dateOfBirth: '1997-04-10',
        weightKg: 65,
        lat: 23.726123,
        lng: 90.397891,
      });
    expect(put1.status).toBe(200);
    expect(put1.body.data.profile.eligibility.eligible).toBe(true);

    // Donor 2: A+ further away (Chattogram)
    await request(app)
      .put('/api/v1/donors/me')
      .set('Authorization', `Bearer ${donor2Token}`)
      .send({
        bloodGroup: 'A+',
        divisionId: 2,
        districtId: 2,
        lat: 22.3569,
        lng: 91.7832,
      });

    // Search for A+ within 10km of Dhaka with compatible groups enabled -> finds O- donor
    const searchRes = await request(app).get('/api/v1/donors/search').query({
      bloodGroup: 'A+',
      component: 'packed_rbc',
      includeCompatible: 'true',
      lat: '23.73',
      lng: '90.40',
      radiusKm: '10',
    });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    const card = searchRes.body.data.items[0];
    expect(card.bloodGroup).toBe('O-');
    expect(card.isExactMatch).toBe(false);
    expect(card.maskedPhone).toContain('****');
    expect(card.approximateLocation).toEqual({ lat: 23.73, lng: 90.4 });

    // Privacy check: sensitive fields must never leak
    expect(card).not.toHaveProperty('phone');
    expect(card).not.toHaveProperty('addressLine');
    expect(card).not.toHaveProperty('dateOfBirth');
    expect(card).not.toHaveProperty('weightKg');
    expect(card).not.toHaveProperty('location');
  });
});
