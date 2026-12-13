import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors.js';
import type { OrgMembershipLookup } from '../../middleware/auth.js';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
  type PlatformRole,
} from '../../shared/domain.js';
import type { AuditService } from '../audit/audit.service.js';
import { hasOrgPermission, type OrgPermission } from '../auth/permissions.js';
import type {
  BloodBankRecord,
  BloodBankRepository,
  InventoryUnitRecord,
} from './blood-bank.repository.js';
import type {
  AddInventoryInput,
  CreateBloodBankInput,
  IssueFefoInput,
  ListBloodBanksQuery,
  TransferStockInput,
  UpdateInventoryInput,
} from './blood-bank.schema.js';

export type PublicStockLevel = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface PublicAvailabilityItem {
  bloodGroup: BloodGroup;
  component: BloodComponent;
  level: PublicStockLevel;
}

export interface ActorContext {
  userId: number;
  role: PlatformRole;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

const LOW_STOCK_THRESHOLD = 3;
const EXPIRING_SOON_DAYS = 7;

export class BloodBankService {
  constructor(
    private readonly repo: BloodBankRepository,
    private readonly lookupOrgRole: OrgMembershipLookup,
    private readonly audit?: AuditService,
  ) {}

  async listFacilities(query: ListBloodBanksQuery) {
    const items = await this.repo.list({
      divisionId: query.divisionId,
      districtId: query.districtId,
      center:
        query.lat !== undefined && query.lng !== undefined
          ? { lat: query.lat, lng: query.lng }
          : undefined,
      radiusKm: query.radiusKm,
      isOpen24h: query.isOpen24h,
    });
    return { items };
  }

  /**
   * Public stock view: exposes ONLY aggregate levels (in_stock / low_stock / out_of_stock).
   * Batch numbers, exact counts, and expiry dates remain confidential to facility staff.
   */
  async getPublicAvailability(bloodBankId: number) {
    const bank = await this.repo.findById(bloodBankId);
    if (!bank) {
      throw new NotFoundError('Blood bank not found', 'BLOOD_BANK_NOT_FOUND');
    }

    const now = new Date();
    const units = await this.repo.listInventory(bloodBankId, 'available');
    const totals = new Map<string, number>();

    for (const unit of units) {
      if (unit.expiresAt.getTime() <= now.getTime()) continue;
      const key = `${unit.bloodGroup}:${unit.component}`;
      totals.set(key, (totals.get(key) ?? 0) + unit.quantity);
    }

    const availability: PublicAvailabilityItem[] = [];
    for (const component of BLOOD_COMPONENTS) {
      for (const bloodGroup of BLOOD_GROUPS) {
        const count = totals.get(`${bloodGroup}:${component}`) ?? 0;
        const level: PublicStockLevel =
          count === 0 ? 'out_of_stock' : count <= LOW_STOCK_THRESHOLD ? 'low_stock' : 'in_stock';
        availability.push({ bloodGroup, component, level });
      }
    }

    return {
      bloodBank: {
        id: bank.id,
        name: bank.name,
        address: bank.address,
        phone: bank.phone,
        isOpen24h: bank.isOpen24h,
        acceptsEmergency: bank.acceptsEmergency,
        location: bank.location,
      },
      availability,
    };
  }

  async createFacility(actor: ActorContext, input: CreateBloodBankInput): Promise<BloodBankRecord> {
    await this.assertOrgPermission(actor, input.organizationId, 'org:manage_inventory');
    const created = await this.repo.create({
      organizationId: input.organizationId,
      name: input.name,
      licenseNumber: input.licenseNumber ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      address: input.address,
      divisionId: input.divisionId,
      districtId: input.districtId,
      upazilaId: input.upazilaId ?? null,
      location: { lat: input.lat, lng: input.lng },
      isOpen24h: input.isOpen24h,
      acceptsEmergency: input.acceptsEmergency,
    });

    await this.recordAudit(actor, 'blood_bank.created', 'blood_bank', String(created.id), {
      organizationId: created.organizationId,
      name: created.name,
    });
    return created;
  }

  async listInventory(actor: ActorContext, bloodBankId: number): Promise<InventoryUnitRecord[]> {
    const bank = await this.requireFacilityAccess(actor, bloodBankId, 'org:manage_inventory');
    await this.repo.markExpiredUnits(bank.id, new Date());
    return this.repo.listInventory(bank.id);
  }

  async addStock(
    actor: ActorContext,
    bloodBankId: number,
    input: AddInventoryInput,
  ): Promise<InventoryUnitRecord> {
    const bank = await this.requireFacilityAccess(actor, bloodBankId, 'org:manage_inventory');
    const unit = await this.repo.addInventoryUnit({
      bloodBankId: bank.id,
      donationLogId: input.donationLogId ?? null,
      bagNumber: input.bagNumber,
      bloodGroup: input.bloodGroup,
      component: input.component,
      quantity: input.quantity,
      volumeMl: input.volumeMl ?? null,
      collectedAt: input.collectedAt,
      expiresAt: input.expiresAt,
      notes: input.notes ?? null,
    });

    await this.recordAudit(actor, 'inventory.added', 'blood_inventory', String(unit.id), {
      bloodBankId: bank.id,
      bloodGroup: unit.bloodGroup,
      component: unit.component,
      quantity: unit.quantity,
    });
    return unit;
  }

  async updateStockUnit(
    actor: ActorContext,
    bloodBankId: number,
    unitId: number,
    input: UpdateInventoryInput,
  ): Promise<InventoryUnitRecord> {
    const bank = await this.requireFacilityAccess(actor, bloodBankId, 'org:manage_inventory');
    const existing = await this.repo.findInventoryUnit(bank.id, unitId);
    if (!existing) {
      throw new NotFoundError('Inventory unit not found', 'INVENTORY_NOT_FOUND');
    }

    const updated = await this.repo.updateInventoryUnit(unitId, {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });

    await this.recordAudit(actor, 'inventory.updated', 'blood_inventory', String(unitId), {
      previousStatus: existing.status,
      newStatus: updated.status,
    });
    return updated;
  }

  /**
   * FEFO (First-Expiry-First-Out) issuing: picks non-expired available units
   * sorted by earliest `expiresAt` first.
   */
  async issueFefo(actor: ActorContext, bloodBankId: number, input: IssueFefoInput) {
    const bank = await this.requireFacilityAccess(actor, bloodBankId, 'org:manage_inventory');
    const now = new Date();
    await this.repo.markExpiredUnits(bank.id, now);

    const candidates = (await this.repo.listInventory(bank.id, 'available'))
      .filter(
        (u) =>
          u.bloodGroup === input.bloodGroup &&
          u.component === input.component &&
          u.expiresAt.getTime() > now.getTime(),
      )
      .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());

    const totalAvailable = candidates.reduce((sum, u) => sum + u.quantity, 0);
    if (totalAvailable < input.units) {
      throw new ConflictError(
        `Insufficient stock: requested ${input.units}, available ${totalAvailable}`,
        'INSUFFICIENT_STOCK',
      );
    }

    let remaining = input.units;
    const issuedUnits: InventoryUnitRecord[] = [];

    for (const unit of candidates) {
      if (remaining <= 0) break;
      if (unit.quantity <= remaining) {
        const updated = await this.repo.updateInventoryUnit(unit.id, {
          status: 'issued',
          notes: input.notes ?? unit.notes,
        });
        issuedUnits.push(updated);
        remaining -= unit.quantity;
      } else {
        await this.repo.updateInventoryUnit(unit.id, {
          quantity: unit.quantity - remaining,
        });
        issuedUnits.push({ ...unit, quantity: remaining, status: 'issued' });
        remaining = 0;
      }
    }

    await this.recordAudit(actor, 'inventory.issued_fefo', 'blood_bank', String(bank.id), {
      bloodGroup: input.bloodGroup,
      component: input.component,
      unitsIssued: input.units,
      unitIds: issuedUnits.map((u) => u.id),
    });

    return { issuedUnits };
  }

  async getAlerts(actor: ActorContext, bloodBankId: number) {
    const bank = await this.requireFacilityAccess(actor, bloodBankId, 'org:manage_inventory');
    const now = new Date();
    const expiredMarked = await this.repo.markExpiredUnits(bank.id, now);

    const available = await this.repo.listInventory(bank.id, 'available');
    const soonCutoff = new Date(now.getTime() + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000);

    const expiringSoon = available.filter(
      (u) => u.expiresAt.getTime() > now.getTime() && u.expiresAt.getTime() <= soonCutoff.getTime(),
    );

    const totals = new Map<string, number>();
    for (const unit of available) {
      const key = `${unit.bloodGroup}:${unit.component}`;
      totals.set(key, (totals.get(key) ?? 0) + unit.quantity);
    }

    const lowStock: Array<{ bloodGroup: BloodGroup; component: BloodComponent; units: number }> = [];
    for (const [key, units] of totals.entries()) {
      if (units <= LOW_STOCK_THRESHOLD) {
        const [bloodGroup, component] = key.split(':') as [BloodGroup, BloodComponent];
        lowStock.push({ bloodGroup, component, units });
      }
    }

    return { expiredMarked, expiringSoon, lowStock };
  }

  async transferStock(actor: ActorContext, sourceBankId: number, input: TransferStockInput) {
    if (sourceBankId === input.targetBloodBankId) {
      throw new BadRequestError('Target blood bank must differ from source blood bank');
    }

    const source = await this.requireFacilityAccess(actor, sourceBankId, 'org:transfer_stock');
    const target = await this.repo.findById(input.targetBloodBankId);
    if (!target) {
      throw new NotFoundError('Target blood bank not found', 'BLOOD_BANK_NOT_FOUND');
    }

    const now = new Date();
    const transferred: InventoryUnitRecord[] = [];

    for (const unitId of input.unitIds) {
      const unit = await this.repo.findInventoryUnit(source.id, unitId);
      if (!unit) {
        throw new NotFoundError(`Inventory unit ${unitId} not found`, 'INVENTORY_NOT_FOUND');
      }
      if (unit.status !== 'available' || unit.expiresAt.getTime() <= now.getTime()) {
        throw new ConflictError(`Unit ${unit.bagNumber} is not available for transfer`, 'UNIT_UNAVAILABLE');
      }

      await this.repo.updateInventoryUnit(unit.id, {
        status: 'transferred',
        notes: input.notes ?? `Transferred to blood bank #${target.id}`,
      });

      const createdAtTarget = await this.repo.addInventoryUnit({
        bloodBankId: target.id,
        donationLogId: unit.donationLogId,
        bagNumber: `${unit.bagNumber}-T${target.id}`,
        bloodGroup: unit.bloodGroup,
        component: unit.component,
        quantity: unit.quantity,
        volumeMl: unit.volumeMl,
        collectedAt: unit.collectedAt,
        expiresAt: unit.expiresAt,
        notes: input.notes ?? `Transferred from ${source.name}`,
      });
      transferred.push(createdAtTarget);
    }

    await this.recordAudit(actor, 'inventory.transferred', 'blood_bank', String(source.id), {
      targetBloodBankId: target.id,
      unitCount: transferred.length,
    });

    return { transferred };
  }

  private async requireFacilityAccess(
    actor: ActorContext,
    bloodBankId: number,
    permission: OrgPermission,
  ): Promise<BloodBankRecord> {
    const bank = await this.repo.findById(bloodBankId);
    if (!bank) {
      throw new NotFoundError('Blood bank not found', 'BLOOD_BANK_NOT_FOUND');
    }
    await this.assertOrgPermission(actor, bank.organizationId, permission);
    return bank;
  }

  private async assertOrgPermission(
    actor: ActorContext,
    organizationId: number,
    permission: OrgPermission,
  ): Promise<void> {
    if (actor.role === 'super_admin') return;
    const memberRole = await this.lookupOrgRole(actor.userId, organizationId);
    if (!memberRole || !hasOrgPermission(memberRole, permission)) {
      throw new ForbiddenError('Insufficient facility permissions');
    }
  }

  private async recordAudit(
    actor: ActorContext,
    action: string,
    entityType: string,
    entityId: string,
    changes: Record<string, unknown>,
  ): Promise<void> {
    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      changes,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      correlationId: actor.requestId,
    });
  }
}
