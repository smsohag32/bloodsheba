import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { DocumentController } from '../../src/modules/documents/document.controller.js';
import { createDocumentRouter } from '../../src/modules/documents/document.routes.js';
import {
  DocumentService,
  type DonationLookupRecord,
  type DonationLookupStore,
} from '../../src/modules/documents/document.service.js';
import type {
  DonorProfileRecord,
  DonorRepository,
  DonorSearchFilter,
  DonorSearchPage,
  DonorUpsertData,
} from '../../src/modules/donors/donor.repository.js';

describe('/api/v1/documents donor card & PDF certificates', () => {
  const tokenService = new TokenService({
    accessSecret: 'documents-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  const verifiedUuid = '22222222-2222-4222-8222-222222222222';
  const pendingUuid = '33333333-3333-4333-8333-333333333333';

  const donorProfile: DonorProfileRecord = {
    id: 1,
    userId: 7,
    userUuid: '77777777-7777-4777-8777-777777777777',
    fullName: 'Sadia Rahman',
    phone: '+8801712345678',
    phoneVerifiedAt: new Date(),
    idVerifiedAt: new Date(),
    bloodGroup: 'B+',
    gender: 'female',
    dateOfBirth: '1997-01-01',
    weightKg: 58,
    divisionId: 1,
    districtId: 1,
    upazilaId: null,
    addressLine: null,
    location: { lat: 23.73, lng: 90.4 },
    isAvailable: true,
    eligibilityStatus: 'eligible',
    lastDonatedAt: new Date(),
    nextEligibleAt: null,
    deferralReason: null,
    deferralUntil: null,
    totalDonations: 6,
    showOnMap: true,
    allowEmergencySms: true,
    regularDonorVerifiedAt: new Date(),
  };

  const donorRepo: DonorRepository = {
    async findByUserId(userId) {
      return userId === 7 ? donorProfile : null;
    },
    async upsert(_d: DonorUpsertData) {
      return donorProfile;
    },
    async updateFields() {
      return donorProfile;
    },
    async search(_f: DonorSearchFilter): Promise<DonorSearchPage> {
      return { items: [], total: 0 };
    },
    async reactivateExpiredCooldowns() {
      return 0;
    },
  };

  const donations: DonationLookupRecord[] = [
    {
      uuid: verifiedUuid,
      donorId: 7,
      donorName: 'Sadia Rahman',
      bloodGroup: 'B+',
      component: 'whole_blood',
      donatedAt: new Date('2026-03-15T10:00:00Z'),
      locationName: 'Dhaka Medical College Hospital',
      verificationStatus: 'verified',
    },
    {
      uuid: pendingUuid,
      donorId: 7,
      donorName: 'Sadia Rahman',
      bloodGroup: 'B+',
      component: 'whole_blood',
      donatedAt: new Date('2026-04-01T10:00:00Z'),
      locationName: null,
      verificationStatus: 'pending',
    },
  ];

  const lookup: DonationLookupStore = {
    async findByUuid(uuid) {
      return donations.find((d) => d.uuid === uuid) ?? null;
    },
  };

  it('returns digital donor card with QR and streams real PDF certificates for verified donations', async () => {
    const service = new DocumentService(donorRepo, lookup, 'https://bloodsheba.org');
    const controller = new DocumentController(service);
    const auth = createAuthMiddleware(tokenService);
    const documentRouter = createDocumentRouter({ controller, authenticate: auth.authenticate });
    const app = createApp({ documentRouter });

    const ownerToken = tokenService.signAccessToken({ sub: donorProfile.userUuid, uid: 7, role: 'user' });
    const otherToken = tokenService.signAccessToken({ sub: 'u-9', uid: 9, role: 'user' });

    const cardRes = await request(app)
      .get('/api/v1/documents/donor-card/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(cardRes.status).toBe(200);
    expect(cardRes.body.data.donorCard.milestones).toContain('5+ Donations');
    expect(cardRes.body.data.donorCard.qrDataUrl).toMatch(/^data:image\/png;base64,/);

    // Verified donation streams valid PDF binary
    const pdfRes = await request(app)
      .get(`/api/v1/documents/certificates/${verifiedUuid}.pdf`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toBe('application/pdf');
    expect(pdfRes.body.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Pending donation cannot issue certificate
    const pendingRes = await request(app)
      .get(`/api/v1/documents/certificates/${pendingUuid}.pdf`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pendingRes.status).toBe(409);

    // Another user cannot download someone else's certificate
    const forbidden = await request(app)
      .get(`/api/v1/documents/certificates/${verifiedUuid}.pdf`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
  });
});
