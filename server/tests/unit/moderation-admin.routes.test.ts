import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { AdminController } from '../../src/modules/admin/admin.controller.js';
import type {
  AdminRepository,
  AuditLogView,
  PlatformAnalyticsSnapshot,
} from '../../src/modules/admin/admin.repository.js';
import { createAdminRouter } from '../../src/modules/admin/admin.routes.js';
import { AdminService } from '../../src/modules/admin/admin.service.js';
import { AuditService, type AuditEntryInput } from '../../src/modules/audit/audit.service.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { ModerationController } from '../../src/modules/moderation/moderation.controller.js';
import type {
  ModerationRepository,
  ReportRecord,
} from '../../src/modules/moderation/moderation.repository.js';
import { createModerationRouter } from '../../src/modules/moderation/moderation.routes.js';
import { ModerationService } from '../../src/modules/moderation/moderation.service.js';

describe('/api/v1/moderation & /api/v1/admin endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'moderation-admin-test-secret-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  it('handles abuse reporting, moderator actions with audit trail, and super-admin analytics', async () => {
    const reports: ReportRecord[] = [];
    const auditTrail: AuditLogView[] = [];
    const verifiedUsers = new Set<number>();
    const suspendedUsers = new Set<number>();

    const auditService = new AuditService({
      async append(entry: AuditEntryInput) {
        auditTrail.push({
          id: auditTrail.length + 1,
          actorId: entry.actorId,
          actorRole: entry.actorRole,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          changes: entry.changes ?? null,
          ipAddress: entry.ipAddress ?? null,
          correlationId: entry.correlationId ?? null,
          createdAt: new Date(),
        });
      },
    });

    const modRepo: ModerationRepository = {
      async createReport(data) {
        const rec: ReportRecord = {
          id: reports.length + 1,
          status: 'open',
          assignedToId: null,
          resolvedById: null,
          resolutionNote: null,
          resolvedAt: null,
          createdAt: new Date(),
          ...data,
        };
        reports.push(rec);
        return rec;
      },
      async listReports() {
        return { items: reports, total: reports.length };
      },
      async findReportById(id) {
        return reports.find((r) => r.id === id) ?? null;
      },
      async updateReport(id, fields) {
        const rec = reports.find((r) => r.id === id)!;
        Object.assign(rec, fields);
        return rec;
      },
      async verifyUserId(userId) {
        verifiedUsers.add(userId);
        return true;
      },
      async suspendUser(userId) {
        suspendedUsers.add(userId);
        return true;
      },
    };

    const adminRepo: AdminRepository = {
      async getAnalytics(): Promise<PlatformAnalyticsSnapshot> {
        return {
          donors: { total: 120, activeAvailable: 85, verified: 40, byBloodGroup: { 'O+': 50 } },
          requests: { total: 30, open: 4, fulfilled: 22 },
          donations: { totalVerified: 45 },
          inventory: { availableUnits: 18 },
          organizations: { activeCount: 6, publishedCamps: 2 },
          moderation: { openReports: 1 },
          notifications: { totalSent: 300, totalFailed: 2 },
        };
      },
      async listAuditLogs() {
        return { items: auditTrail, total: auditTrail.length };
      },
    };

    const auth = createAuthMiddleware(tokenService);
    const moderationRouter = createModerationRouter({
      controller: new ModerationController(new ModerationService(modRepo, auditService)),
      authenticate: auth.authenticate,
      requirePermission: auth.requirePermission,
    });
    const adminRouter = createAdminRouter({
      controller: new AdminController(new AdminService(adminRepo)),
      authenticate: auth.authenticate,
      requirePermission: auth.requirePermission,
    });

    const app = createApp({ moderationRouter, adminRouter });

    const userToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'user' });
    const modToken = tokenService.signAccessToken({ sub: 'u-2', uid: 2, role: 'moderator' });
    const adminToken = tokenService.signAccessToken({ sub: 'u-3', uid: 3, role: 'super_admin' });

    // User submits fake-number report
    const reportRes = await request(app)
      .post('/api/v1/moderation/reports')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        targetType: 'user',
        targetId: 99,
        reportedUserId: 99,
        reason: 'broker_scam',
        description: 'Asked for money before donating.',
      });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.data.report.id as number;

    // Regular user cannot read moderation queue
    const modBlocked = await request(app)
      .get('/api/v1/moderation/reports')
      .set('Authorization', `Bearer ${userToken}`);
    expect(modBlocked.status).toBe(403);

    // Moderator resolves report, verifies ID, and suspends scammer
    const resolved = await request(app)
      .patch(`/api/v1/moderation/reports/${reportId}`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ status: 'resolved', resolutionNote: 'Account suspended after review' });
    expect(resolved.status).toBe(200);

    const verified = await request(app)
      .post('/api/v1/moderation/users/55/verify-id')
      .set('Authorization', `Bearer ${modToken}`);
    expect(verified.status).toBe(200);
    expect(verifiedUsers.has(55)).toBe(true);

    const suspended = await request(app)
      .post('/api/v1/moderation/users/99/suspend')
      .set('Authorization', `Bearer ${modToken}`)
      .send({ reason: 'Confirmed blood broker scam' });
    expect(suspended.status).toBe(200);
    expect(suspendedUsers.has(99)).toBe(true);

    // Moderator cannot access super-admin analytics
    const analyticsBlocked = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${modToken}`);
    expect(analyticsBlocked.status).toBe(403);

    // Super admin sees analytics and immutable audit trail
    const analyticsRes = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.analytics.donors.total).toBe(120);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.items).toHaveLength(3);
  });
});
