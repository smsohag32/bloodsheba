import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { AdminController } from '../../src/modules/admin/admin.controller.js';
import type { AdminRepository } from '../../src/modules/admin/admin.repository.js';
import { createAdminRouter } from '../../src/modules/admin/admin.routes.js';
import { AdminService } from '../../src/modules/admin/admin.service.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { BloodBankController } from '../../src/modules/blood-banks/blood-bank.controller.js';
import type { BloodBankRepository } from '../../src/modules/blood-banks/blood-bank.repository.js';
import { createBloodBankRouter } from '../../src/modules/blood-banks/blood-bank.routes.js';
import { BloodBankService } from '../../src/modules/blood-banks/blood-bank.service.js';
import { DonorController } from '../../src/modules/donors/donor.controller.js';
import type { DonorRepository } from '../../src/modules/donors/donor.repository.js';
import { createDonorRouter } from '../../src/modules/donors/donor.routes.js';
import { DonorService } from '../../src/modules/donors/donor.service.js';
import { ModerationController } from '../../src/modules/moderation/moderation.controller.js';
import type { ModerationRepository } from '../../src/modules/moderation/moderation.repository.js';
import { createModerationRouter } from '../../src/modules/moderation/moderation.routes.js';
import { ModerationService } from '../../src/modules/moderation/moderation.service.js';
import { OrganizationController } from '../../src/modules/organizations/organization.controller.js';
import type { OrganizationRepository } from '../../src/modules/organizations/organization.repository.js';
import { createOrganizationRouter } from '../../src/modules/organizations/organization.routes.js';
import { OrganizationService } from '../../src/modules/organizations/organization.service.js';

/**
 * Cross-module security & authorization audit verifying authentication gates,
 * role boundaries, malformed JSON handling, and rate-limit enforcement.
 */
describe('security & authorization audit', () => {
  const tokenService = new TokenService({
    accessSecret: 'security-audit-secret-key-minimum-32-characters',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  function createAuditApp(rateLimitMax = 50) {
    const auth = createAuthMiddleware(tokenService, async () => null);

    const donorRouter = createDonorRouter({
      controller: new DonorController(new DonorService({} as DonorRepository)),
      authenticate: auth.authenticate,
    });
    const bloodBankRouter = createBloodBankRouter({
      controller: new BloodBankController(
        new BloodBankService(
          {
            async findById() {
              return {
                id: 1,
                organizationId: 10,
                name: 'Audit Bank',
                licenseNumber: null,
                phone: null,
                email: null,
                address: 'Dhaka',
                divisionId: 1,
                districtId: 1,
                upazilaId: null,
                location: { lat: 23.73, lng: 90.4 },
                isOpen24h: true,
                acceptsEmergency: true,
                status: 'active',
              };
            },
          } as unknown as BloodBankRepository,
          async () => null,
        ),
      ),
      authenticate: auth.authenticate,
    });
    const organizationRouter = createOrganizationRouter({
      controller: new OrganizationController(new OrganizationService({} as OrganizationRepository)),
      authenticate: auth.authenticate,
      requireOrgPermission: auth.requireOrgPermission,
    });
    const moderationRouter = createModerationRouter({
      controller: new ModerationController(new ModerationService({} as ModerationRepository)),
      authenticate: auth.authenticate,
      requirePermission: auth.requirePermission,
    });
    const adminRouter = createAdminRouter({
      controller: new AdminController(new AdminService({} as AdminRepository)),
      authenticate: auth.authenticate,
      requirePermission: auth.requirePermission,
    });

    return createApp({
      rateLimit: { windowMs: 60_000, max: rateLimitMax },
      donorRouter,
      bloodBankRouter,
      organizationRouter,
      moderationRouter,
      adminRouter,
    });
  }

  it('rejects unauthenticated access to every protected endpoint with 401', async () => {
    const app = createAuditApp();
    const protectedEndpoints: Array<{ method: 'get' | 'post'; path: string }> = [
      { method: 'get', path: '/api/v1/donors/me' },
      { method: 'get', path: '/api/v1/blood-banks/1/inventory' },
      { method: 'post', path: '/api/v1/organizations/10/donors/import' },
      { method: 'get', path: '/api/v1/moderation/reports' },
      { method: 'get', path: '/api/v1/admin/analytics' },
      { method: 'get', path: '/api/v1/admin/audit-logs' },
    ];

    for (const ep of protectedEndpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status, `${ep.method.toUpperCase()} ${ep.path}`).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('blocks privilege escalation across user, moderator, and organization boundaries with 403', async () => {
    const app = createAuditApp();
    const userToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'user' });
    const modToken = tokenService.signAccessToken({ sub: 'u-2', uid: 2, role: 'moderator' });

    expect(
      (await request(app).get('/api/v1/moderation/reports').set('Authorization', `Bearer ${userToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/analytics').set('Authorization', `Bearer ${userToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/analytics').set('Authorization', `Bearer ${modToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/admin/audit-logs').set('Authorization', `Bearer ${modToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/api/v1/blood-banks/1/inventory').set('Authorization', `Bearer ${userToken}`)).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/v1/organizations/10/donors/import')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ csv: 'fullName,phone,bloodGroup\nA,01712345678,O+' })
      ).status,
    ).toBe(403);
  });

  it('handles malformed JSON safely and enforces API rate limiting', async () => {
    const app = createAuditApp(2);

    const badJson = await request(app)
      .post('/api/v1/organizations')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');

    await request(app).get('/api/v1');
    await request(app).get('/api/v1');
    const limited = await request(app).get('/api/v1');
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
