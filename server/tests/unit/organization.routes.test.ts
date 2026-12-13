import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import type { ParsedDonorCsvRow } from '../../src/modules/organizations/csv-import.js';
import { OrganizationController } from '../../src/modules/organizations/organization.controller.js';
import type {
  OrganizationMemberRecord,
  OrganizationRecord,
  OrganizationRepository,
} from '../../src/modules/organizations/organization.repository.js';
import { createOrganizationRouter } from '../../src/modules/organizations/organization.routes.js';
import { OrganizationService } from '../../src/modules/organizations/organization.service.js';

class InMemoryOrgRepo implements OrganizationRepository {
  orgs: OrganizationRecord[] = [];
  members: OrganizationMemberRecord[] = [];
  private orgSeq = 1;
  private memberSeq = 1;

  async findById(id: number) {
    return this.orgs.find((o) => o.id === id) ?? null;
  }
  async findBySlug(slug: string) {
    return this.orgs.find((o) => o.slug === slug) ?? null;
  }
  async list() {
    return this.orgs;
  }
  async create(
    data: Omit<OrganizationRecord, 'id' | 'status' | 'verifiedAt'>,
    ownerUserId: number,
  ) {
    const org: OrganizationRecord = {
      id: this.orgSeq++,
      status: 'active',
      verifiedAt: null,
      ...data,
    };
    this.orgs.push(org);
    this.members.push({
      id: this.memberSeq++,
      organizationId: org.id,
      userId: ownerUserId,
      fullName: 'Club Owner',
      phone: '+8801711111111',
      role: 'owner',
      status: 'active',
      memberCode: null,
      joinedAt: new Date(),
      endorsedAt: null,
      endorsedById: null,
    });
    return org;
  }
  async listMembers(organizationId: number) {
    return this.members.filter((m) => m.organizationId === organizationId);
  }
  async upsertMember(data: {
    organizationId: number;
    userId: number;
    role: OrganizationMemberRecord['role'];
    memberCode: string | null;
  }) {
    const rec: OrganizationMemberRecord = {
      id: this.memberSeq++,
      organizationId: data.organizationId,
      userId: data.userId,
      fullName: `User ${data.userId}`,
      phone: `+88018000000${String(data.userId).padStart(2, '0')}`,
      role: data.role,
      status: 'active',
      memberCode: data.memberCode,
      joinedAt: new Date(),
      endorsedAt: null,
      endorsedById: null,
    };
    this.members.push(rec);
    return rec;
  }
  async endorseMember(organizationId: number, userId: number, endorsedById: number, at: Date) {
    const m = this.members.find((x) => x.organizationId === organizationId && x.userId === userId);
    if (!m) return null;
    m.endorsedAt = at;
    m.endorsedById = endorsedById;
    return m;
  }
  async importRosterRows(organizationId: number, rows: ParsedDonorCsvRow[]) {
    for (const r of rows) {
      this.members.push({
        id: this.memberSeq++,
        organizationId,
        userId: 100 + this.memberSeq,
        fullName: r.fullName,
        phone: r.phone,
        role: 'member',
        status: 'active',
        memberCode: r.memberCode,
        joinedAt: new Date(),
        endorsedAt: null,
        endorsedById: null,
      });
    }
    return rows.length;
  }
}

describe('/api/v1/organizations portal & CSV import endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'org-routes-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  it('creates a university club, endorses members, and imports CSV with duplicate & row error reporting', async () => {
    const repo = new InMemoryOrgRepo();
    const service = new OrganizationService(repo);
    const controller = new OrganizationController(service);
    const auth = createAuthMiddleware(tokenService, async (userId, orgId) => {
      const m = repo.members.find((x) => x.userId === userId && x.organizationId === orgId);
      return m ? m.role : null;
    });
    const organizationRouter = createOrganizationRouter({
      controller,
      authenticate: auth.authenticate,
      requireOrgPermission: auth.requireOrgPermission,
    });
    const app = createApp({ organizationRouter });

    const ownerToken = tokenService.signAccessToken({ sub: 'u-1', uid: 1, role: 'user' });

    const createRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        slug: 'du-blood-club',
        name: 'Dhaka University Blood Club',
        type: 'university_club',
      });
    expect(createRes.status).toBe(201);
    const orgId = createRes.body.data.organization.id as number;

    // Public lookup by custom slug
    const bySlug = await request(app).get('/api/v1/organizations/du-blood-club');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.data.organization.name).toBe('Dhaka University Blood Club');

    // Add and endorse a member
    await request(app)
      .post(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ userId: 2, role: 'member', memberCode: 'DU-2026-01' });

    const endorsed = await request(app)
      .post(`/api/v1/organizations/${orgId}/members/2/endorse`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(endorsed.status).toBe(200);
    expect(endorsed.body.data.member.endorsedAt).toBeTruthy();

    // CSV bulk import: 1 valid, 1 duplicate in-file, 1 existing roster duplicate, 1 invalid row
    const csv = [
      'fullName,phone,bloodGroup,memberCode',
      'Tanvir Ahmed,01712345678,A+,DU-01',
      'Duplicate In File,01712345678,A+,DU-02',
      'Already In Roster,01711111111,O+,DU-03',
      'Bad Blood Group,01812345678,XYZ,DU-04',
    ].join('\n');

    const importRes = await request(app)
      .post(`/api/v1/organizations/${orgId}/donors/import`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ csv });

    expect(importRes.status).toBe(200);
    expect(importRes.body.data).toMatchObject({
      totalRows: 4,
      importedCount: 1,
      duplicateCount: 2,
      errorCount: 1,
    });
  });
});
