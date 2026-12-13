import { Op, type WhereOptions } from 'sequelize';
import { fromPoint, haversineDistanceKm, toPoint, type LatLng } from '../../database/geo.js';
import type {
  BloodBankStatus,
  BloodComponent,
  BloodGroup,
  InventoryStatus,
} from '../../shared/domain.js';
import { BloodBank } from './blood-bank.model.js';
import { BloodInventory } from './blood-inventory.model.js';

export interface BloodBankRecord {
  id: number;
  organizationId: number;
  name: string;
  licenseNumber: string | null;
  phone: string | null;
  email: string | null;
  address: string;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  location: LatLng;
  isOpen24h: boolean;
  acceptsEmergency: boolean;
  status: BloodBankStatus;
}

export interface InventoryUnitRecord {
  id: number;
  bloodBankId: number;
  donationLogId: number | null;
  bagNumber: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  quantity: number;
  volumeMl: number | null;
  collectedAt: Date;
  expiresAt: Date;
  status: InventoryStatus;
  notes: string | null;
  createdAt: Date;
}

export interface BloodBankRepository {
  findById(id: number): Promise<BloodBankRecord | null>;
  list(filter: {
    divisionId?: number;
    districtId?: number;
    center?: LatLng;
    radiusKm?: number;
    isOpen24h?: boolean;
  }): Promise<Array<BloodBankRecord & { distanceKm: number | null }>>;
  create(data: Omit<BloodBankRecord, 'id' | 'status'>): Promise<BloodBankRecord>;
  listInventory(bloodBankId: number, status?: InventoryStatus): Promise<InventoryUnitRecord[]>;
  findInventoryUnit(bloodBankId: number, unitId: number): Promise<InventoryUnitRecord | null>;
  addInventoryUnit(
    data: Omit<InventoryUnitRecord, 'id' | 'status' | 'createdAt'>,
  ): Promise<InventoryUnitRecord>;
  updateInventoryUnit(
    unitId: number,
    fields: Partial<{ status: InventoryStatus; notes: string | null; quantity: number }>,
  ): Promise<InventoryUnitRecord>;
  markExpiredUnits(bloodBankId: number, now: Date): Promise<number>;
}

function mapBank(row: BloodBank): BloodBankRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    organizationId: plain.organizationId,
    name: plain.name,
    licenseNumber: plain.licenseNumber,
    phone: plain.phone,
    email: plain.email,
    address: plain.address,
    divisionId: plain.divisionId,
    districtId: plain.districtId,
    upazilaId: plain.upazilaId,
    location: fromPoint(plain.location),
    isOpen24h: plain.isOpen24h,
    acceptsEmergency: plain.acceptsEmergency,
    status: plain.status,
  };
}

function mapUnit(row: BloodInventory): InventoryUnitRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    bloodBankId: plain.bloodBankId,
    donationLogId: plain.donationLogId,
    bagNumber: plain.bagNumber,
    bloodGroup: plain.bloodGroup,
    component: plain.component,
    quantity: plain.quantity,
    volumeMl: plain.volumeMl,
    collectedAt: plain.collectedAt,
    expiresAt: plain.expiresAt,
    status: plain.status,
    notes: plain.notes,
    createdAt: plain.createdAt,
  };
}

export class SequelizeBloodBankRepository implements BloodBankRepository {
  async findById(id: number): Promise<BloodBankRecord | null> {
    const row = await BloodBank.findByPk(id);
    return row ? mapBank(row) : null;
  }

  async list(filter: {
    divisionId?: number;
    districtId?: number;
    center?: LatLng;
    radiusKm?: number;
    isOpen24h?: boolean;
  }): Promise<Array<BloodBankRecord & { distanceKm: number | null }>> {
    const where: WhereOptions = { status: 'active' };
    if (filter.divisionId) where.divisionId = filter.divisionId;
    if (filter.districtId) where.districtId = filter.districtId;
    if (filter.isOpen24h !== undefined) where.isOpen24h = filter.isOpen24h;

    const rows = await BloodBank.findAll({ where });
    return rows
      .map((row) => {
        const bank = mapBank(row);
        const distanceKm = filter.center ? haversineDistanceKm(filter.center, bank.location) : null;
        return { ...bank, distanceKm };
      })
      .filter((item) => filter.radiusKm === undefined || (item.distanceKm ?? Infinity) <= filter.radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }

  async create(data: Omit<BloodBankRecord, 'id' | 'status'>): Promise<BloodBankRecord> {
    const row = await BloodBank.create({
      organizationId: data.organizationId,
      name: data.name,
      licenseNumber: data.licenseNumber,
      phone: data.phone,
      email: data.email,
      address: data.address,
      divisionId: data.divisionId,
      districtId: data.districtId,
      upazilaId: data.upazilaId,
      location: toPoint(data.location),
      isOpen24h: data.isOpen24h,
      acceptsEmergency: data.acceptsEmergency,
      deletedAt: null,
    });
    return mapBank(row);
  }

  async listInventory(bloodBankId: number, status?: InventoryStatus): Promise<InventoryUnitRecord[]> {
    const where: WhereOptions = { bloodBankId };
    if (status) where.status = status;
    const rows = await BloodInventory.findAll({
      where,
      order: [['expiresAt', 'ASC']],
    });
    return rows.map(mapUnit);
  }

  async findInventoryUnit(bloodBankId: number, unitId: number): Promise<InventoryUnitRecord | null> {
    const row = await BloodInventory.findOne({ where: { id: unitId, bloodBankId } });
    return row ? mapUnit(row) : null;
  }

  async addInventoryUnit(
    data: Omit<InventoryUnitRecord, 'id' | 'status' | 'createdAt'>,
  ): Promise<InventoryUnitRecord> {
    const row = await BloodInventory.create({
      bloodBankId: data.bloodBankId,
      donationLogId: data.donationLogId,
      bagNumber: data.bagNumber,
      bloodGroup: data.bloodGroup,
      component: data.component,
      quantity: data.quantity,
      volumeMl: data.volumeMl,
      collectedAt: data.collectedAt,
      expiresAt: data.expiresAt,
      notes: data.notes,
    });
    return mapUnit(row);
  }

  async updateInventoryUnit(
    unitId: number,
    fields: Partial<{ status: InventoryStatus; notes: string | null; quantity: number }>,
  ): Promise<InventoryUnitRecord> {
    await BloodInventory.update(fields, { where: { id: unitId } });
    const row = await BloodInventory.findByPk(unitId);
    return mapUnit(row!);
  }

  async markExpiredUnits(bloodBankId: number, now: Date): Promise<number> {
    const [affected] = await BloodInventory.update(
      { status: 'expired' },
      {
        where: {
          bloodBankId,
          status: 'available',
          expiresAt: { [Op.lte]: now },
        },
      },
    );
    return affected;
  }
}
