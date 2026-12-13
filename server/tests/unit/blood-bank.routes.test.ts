import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { TokenService } from '../../src/modules/auth/token.service.js';
import { BloodBankController } from '../../src/modules/blood-banks/blood-bank.controller.js';
import type {
  BloodBankRecord,
  BloodBankRepository,
  InventoryUnitRecord,
} from '../../src/modules/blood-banks/blood-bank.repository.js';
import { createBloodBankRouter } from '../../src/modules/blood-banks/blood-bank.routes.js';
import { BloodBankService } from '../../src/modules/blood-banks/blood-bank.service.js';

class InMemoryBloodBankRepo implements BloodBankRepository {
  banks: BloodBankRecord[] = [
    {
      id: 1,
      organizationId: 10,
      name: 'Dhaka Central Blood Bank',
      licenseNumber: 'LIC-001',
      phone: '+8801711111111',
      email: null,
      address: 'Dhaka',
      divisionId: 1,
      districtId: 1,
      upazilaId: null,
      location: { lat: 23.73, lng: 90.4 },
      isOpen24h: true,
      acceptsEmergency: true,
      status: 'active',
    },
    {
      id: 2,
      organizationId: 20,
      name: 'Chattogram Medical Blood Bank',
      licenseNumber: 'LIC-002',
      phone: '+8801722222222',
      email: null,
      address: 'Chattogram',
      divisionId: 2,
      districtId: 2,
      upazilaId: null,
      location: { lat: 22.35, lng: 91.78 },
      isOpen24h: true,
      acceptsEmergency: true,
      status: 'active',
    },
  ];
  units: InventoryUnitRecord[] = [];
  private bankSeq = 3;
  private unitSeq = 1;

  async findById(id: number): Promise<BloodBankRecord | null> {
    return this.banks.find((b) => b.id === id) ?? null;
  }

  async list(): Promise<Array<BloodBankRecord & { distanceKm: number | null }>> {
    return this.banks.map((b) => ({ ...b, distanceKm: null }));
  }

  async create(data: Omit<BloodBankRecord, 'id' | 'status'>): Promise<BloodBankRecord> {
    const bank: BloodBankRecord = { id: this.bankSeq++, status: 'active', ...data };
    this.banks.push(bank);
    return bank;
  }

  async listInventory(bloodBankId: number, status?: InventoryUnitRecord['status']) {
    return this.units.filter(
      (u) => u.bloodBankId === bloodBankId && (!status || u.status === status),
    );
  }

  async findInventoryUnit(bloodBankId: number, unitId: number) {
    return this.units.find((u) => u.bloodBankId === bloodBankId && u.id === unitId) ?? null;
  }

  async addInventoryUnit(data: Omit<InventoryUnitRecord, 'id' | 'status' | 'createdAt'>) {
    const rec: InventoryUnitRecord = {
      id: this.unitSeq++,
      status: 'available',
      createdAt: new Date(),
      ...data,
    };
    this.units.push(rec);
    return rec;
  }

  async updateInventoryUnit(unitId: number, fields: Partial<InventoryUnitRecord>) {
    const rec = this.units.find((u) => u.id === unitId)!;
    Object.assign(rec, fields);
    return rec;
  }

  async markExpiredUnits(bloodBankId: number, now: Date) {
    let count = 0;
    for (const u of this.units) {
      if (u.bloodBankId === bloodBankId && u.status === 'available' && u.expiresAt <= now) {
        u.status = 'expired';
        count += 1;
      }
    }
    return count;
  }
}

describe('/api/v1/blood-banks inventory & FEFO endpoints', () => {
  const tokenService = new TokenService({
    accessSecret: 'blood-bank-test-secret-with-at-least-32-chars',
    accessTtlSeconds: 600,
    refreshTtlDays: 7,
  });

  function setup() {
    const repo = new InMemoryBloodBankRepo();
    const service = new BloodBankService(repo, async (userId, orgId) => {
      if (userId === 5 && orgId === 10) return 'manager';
      return null;
    });
    const controller = new BloodBankController(service);
    const auth = createAuthMiddleware(tokenService);
    const bloodBankRouter = createBloodBankRouter({ controller, authenticate: auth.authenticate });
    const app = createApp({ bloodBankRouter });
    return { app, repo };
  }

  it('adds stock, exposes only aggregate levels publicly, issues FEFO, and transfers units', async () => {
    const { app, repo } = setup();
    const managerToken = tokenService.signAccessToken({ sub: 'u-5', uid: 5, role: 'user' });
    const outsiderToken = tokenService.signAccessToken({ sub: 'u-9', uid: 9, role: 'user' });

    const now = Date.now();
    // Outsider cannot add stock
    const blocked = await request(app)
      .post('/api/v1/blood-banks/1/inventory')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({
        bagNumber: 'BAG-LATER',
        bloodGroup: 'O+',
        component: 'whole_blood',
        collectedAt: new Date(now - 86400_000).toISOString(),
        expiresAt: new Date(now + 20 * 86400_000).toISOString(),
      });
    expect(blocked.status).toBe(403);

    // Manager adds two bags with different expiry dates
    const bagLater = await request(app)
      .post('/api/v1/blood-banks/1/inventory')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        bagNumber: 'BAG-LATER',
        bloodGroup: 'O+',
        component: 'whole_blood',
        collectedAt: new Date(now - 86400_000).toISOString(),
        expiresAt: new Date(now + 25 * 86400_000).toISOString(),
      });
    expect(bagLater.status).toBe(201);

    const bagEarlier = await request(app)
      .post('/api/v1/blood-banks/1/inventory')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        bagNumber: 'BAG-EARLIER',
        bloodGroup: 'O+',
        component: 'whole_blood',
        collectedAt: new Date(now - 5 * 86400_000).toISOString(),
        expiresAt: new Date(now + 4 * 86400_000).toISOString(),
      });
    expect(bagEarlier.status).toBe(201);

    // Public availability exposes only aggregate levels, never bag numbers
    const pub = await request(app).get('/api/v1/blood-banks/1/availability');
    expect(pub.status).toBe(200);
    const oPosWhole = pub.body.data.availability.find(
      (a: { bloodGroup: string; component: string }) =>
        a.bloodGroup === 'O+' && a.component === 'whole_blood',
    );
    expect(oPosWhole.level).toBe('low_stock');
    expect(JSON.stringify(pub.body)).not.toContain('BAG-EARLIER');

    // FEFO issues the earlier-expiring bag first
    const fefo = await request(app)
      .post('/api/v1/blood-banks/1/inventory/issue-fefo')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ bloodGroup: 'O+', component: 'whole_blood', units: 1 });
    expect(fefo.status).toBe(200);
    expect(fefo.body.data.issuedUnits[0].bagNumber).toBe('BAG-EARLIER');

    // Transfer remaining bag to Blood Bank 2
    const transfer = await request(app)
      .post('/api/v1/blood-banks/1/inventory/transfer')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ targetBloodBankId: 2, unitIds: [bagLater.body.data.unit.id] });
    expect(transfer.status).toBe(200);
    expect(transfer.body.data.transferred).toHaveLength(1);
    expect(repo.units.filter((u) => u.bloodBankId === 2 && u.status === 'available')).toHaveLength(1);
  });
});
