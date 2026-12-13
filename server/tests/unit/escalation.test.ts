import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type {
  DonorProfileRecord,
  DonorRepository,
  DonorSearchFilter,
  DonorSearchPage,
  DonorUpsertData,
} from '../../src/modules/donors/donor.repository.js';
import {
  buildEscalationPlan,
  EscalationProcessor,
  type EscalationNotification,
  type EscalationNotificationSink,
} from '../../src/modules/requests/escalation.policy.js';
import type {
  BloodRequestRecord,
  CreateBloodRequestData,
  RequestListFilter,
  RequestRepository,
  RequestResponseRecord,
} from '../../src/modules/requests/request.repository.js';

function makeRequest(overrides: Partial<BloodRequestRecord> = {}): BloodRequestRecord {
  return {
    id: 1,
    uuid: randomUUID(),
    requesterId: 100,
    patientName: 'Patient A',
    patientAge: 35,
    patientGender: 'male',
    medicalCondition: null,
    bloodGroup: 'A+',
    component: 'whole_blood',
    unitsRequired: 1,
    unitsFulfilled: 0,
    allowCompatible: true,
    hospitalName: 'Dhaka Medical College',
    bloodBankId: null,
    hospitalAddress: null,
    divisionId: 1,
    districtId: 1,
    upazilaId: null,
    location: { lat: 23.726, lng: 90.398 },
    urgency: 'critical',
    requiredBy: new Date(Date.now() + 3600_000),
    contactPhone: '+8801712345678',
    prescriptionFileKey: null,
    status: 'open',
    escalationTier: 0,
    lastEscalatedAt: null,
    fulfilledAt: null,
    expiredAt: null,
    cancelledAt: null,
    cancellationReason: null,
    chatArchivedAt: null,
    idempotencyKey: null,
    createdAt: new Date(),
    responses: [],
    ...overrides,
  };
}

function makeDonor(userId: number): DonorProfileRecord {
  return {
    id: userId,
    userId,
    userUuid: `donor-${userId}`,
    fullName: `Donor ${userId}`,
    phone: `+88018123456${String(userId).padStart(2, '0')}`,
    phoneVerifiedAt: new Date(),
    idVerifiedAt: null,
    bloodGroup: 'A+',
    gender: 'male',
    dateOfBirth: '1995-01-01',
    weightKg: 68,
    divisionId: 1,
    districtId: 1,
    upazilaId: null,
    addressLine: null,
    location: { lat: 23.727, lng: 90.399 },
    isAvailable: true,
    eligibilityStatus: 'eligible',
    lastDonatedAt: null,
    nextEligibleAt: null,
    deferralReason: null,
    deferralUntil: null,
    totalDonations: 1,
    showOnMap: true,
    allowEmergencySms: true,
    regularDonorVerifiedAt: null,
  };
}

describe('multi-tier SOS escalation engine', () => {
  it('builds the 3-tier escalation schedule with defaults', () => {
    const plan = buildEscalationPlan();
    expect(plan).toHaveLength(3);
    expect(plan[0]).toMatchObject({ tier: 1, delayMinutes: 0, radiusKm: 5 });
    expect(plan[1]).toMatchObject({ tier: 2, delayMinutes: 15, radiusKm: 15, notifyClubsAndNgos: true });
    expect(plan[2]).toMatchObject({
      tier: 3,
      delayMinutes: 30,
      includeDistrictScope: true,
      notifyBloodBanks: true,
    });
  });

  it('dispatches idempotent notifications, excludes requester, and advances escalation tier', async () => {
    let storedRequest = makeRequest();
    const requestRepo = {
      async findById() {
        return storedRequest;
      },
      async updateRequest(_id: number, fields: Partial<BloodRequestRecord>) {
        storedRequest = { ...storedRequest, ...fields };
        return storedRequest;
      },
    } as unknown as RequestRepository;

    const donorRepo = {
      async search(_filter: DonorSearchFilter): Promise<DonorSearchPage> {
        return {
          items: [
            { profile: makeDonor(100), distanceKm: 0.1 }, // requester (must skip)
            { profile: makeDonor(201), distanceKm: 1.2 },
            { profile: makeDonor(202), distanceKm: 2.5 },
          ],
          total: 3,
        };
      },
      async findByUserId() {
        return null;
      },
      async upsert(_d: DonorUpsertData) {
        return makeDonor(1);
      },
      async updateFields() {
        return null;
      },
      async reactivateExpiredCooldowns() {
        return 0;
      },
    } as DonorRepository;

    const seenKeys = new Set<string>();
    const dispatched: EscalationNotification[] = [];
    const sink: EscalationNotificationSink = {
      async dispatch(n) {
        if (seenKeys.has(n.idempotencyKey)) return false;
        seenKeys.add(n.idempotencyKey);
        dispatched.push(n);
        return true;
      },
    };

    const processor = new EscalationProcessor(requestRepo, donorRepo, sink);

    const tier1 = await processor.execute(1, 1);
    expect(tier1.skipped).toBe(false);
    expect(tier1.dispatchedCount).toBe(2);
    expect(storedRequest.escalationTier).toBe(1);
    expect(dispatched.every((d) => d.recipientMasked.includes('****'))).toBe(true);

    // Repeating tier 1 is idempotently skipped
    const duplicate = await processor.execute(1, 1);
    expect(duplicate.skipped).toBe(true);
    expect(duplicate.reason).toBe('tier_already_processed');

    // Fulfilled request skips tier 2
    storedRequest.status = 'fulfilled';
    const afterFulfilled = await processor.execute(1, 2);
    expect(afterFulfilled.skipped).toBe(true);
    expect(afterFulfilled.reason).toBe('request_fulfilled');
  });

  // Keep unused imported types referenced for strict TS
  it('validates helper types cleanly', () => {
    const _unused: [CreateBloodRequestData?, RequestListFilter?, RequestResponseRecord?] = [];
    expect(_unused).toHaveLength(0);
  });
});
