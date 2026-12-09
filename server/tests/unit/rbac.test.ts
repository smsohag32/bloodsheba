import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { sendOk } from '../../src/common/http.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { hasOrgPermission, hasPlatformPermission } from '../../src/modules/auth/permissions.js';
import { TokenService } from '../../src/modules/auth/token.service.js';

describe('RBAC permissions & middleware', () => {
  const tokenService = new TokenService({
    accessSecret: 'rbac-test-secret-key-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  it('enforces platform and organization permission matrices', () => {
    expect(hasPlatformPermission('user', 'donor:search')).toBe(true);
    expect(hasPlatformPermission('user', 'moderation:suspend_users')).toBe(false);
    expect(hasPlatformPermission('moderator', 'moderation:suspend_users')).toBe(true);
    expect(hasPlatformPermission('moderator', 'admin:manage_settings')).toBe(false);
    expect(hasPlatformPermission('super_admin', 'admin:manage_settings')).toBe(true);

    expect(hasOrgPermission('member', 'org:manage_inventory')).toBe(false);
    expect(hasOrgPermission('manager', 'org:manage_inventory')).toBe(true);
    expect(hasOrgPermission('manager', 'org:import_donors')).toBe(false);
    expect(hasOrgPermission('admin', 'org:import_donors')).toBe(true);
  });

  it('guards routes with authenticate, requireRole, requirePermission, and requireOrgPermission', async () => {
    const auth = createAuthMiddleware(tokenService, async (userId, orgId) => {
      if (userId === 10 && orgId === 5) return 'manager';
      return null;
    });

    const app = express();
    app.get('/me', auth.authenticate, (req, res) => sendOk(res, req.auth));
    app.get('/mod', auth.authenticate, auth.requirePermission('moderation:review_reports'), (_req, res) =>
      sendOk(res, { ok: true }),
    );
    app.get(
      '/orgs/:organizationId/inventory',
      auth.authenticate,
      auth.requireOrgPermission('org:manage_inventory'),
      (_req, res) => sendOk(res, { ok: true }),
    );
    app.use(errorHandler);

    const userToken = tokenService.signAccessToken({ sub: 'u-10', uid: 10, role: 'user' });
    const modToken = tokenService.signAccessToken({ sub: 'u-20', uid: 20, role: 'moderator' });
    const adminToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'super_admin' });

    // Missing token -> 401
    expect((await request(app).get('/me')).status).toBe(401);

    // Valid token -> 200
    const meRes = await request(app).get('/me').set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data).toEqual({ userId: 10, uuid: 'u-10', role: 'user' });

    // Platform permission check
    expect((await request(app).get('/mod').set('Authorization', `Bearer ${userToken}`)).status).toBe(403);
    expect((await request(app).get('/mod').set('Authorization', `Bearer ${modToken}`)).status).toBe(200);

    // Org-scoped permission check
    expect(
      (await request(app).get('/orgs/5/inventory').set('Authorization', `Bearer ${userToken}`)).status,
    ).toBe(200);
    expect(
      (await request(app).get('/orgs/99/inventory').set('Authorization', `Bearer ${userToken}`)).status,
    ).toBe(403);
    expect(
      (await request(app).get('/orgs/99/inventory').set('Authorization', `Bearer ${adminToken}`)).status,
    ).toBe(200);
  });
});
