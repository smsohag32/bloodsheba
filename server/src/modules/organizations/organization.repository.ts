import { randomBytes } from 'node:crypto';
import type { WhereOptions } from 'sequelize';
import type {
  MembershipStatus,
  OrganizationMemberRole,
  OrganizationStatus,
  OrganizationType,
} from '../../shared/domain.js';
import { hashPassword } from '../auth/password.js';
import { User } from '../users/user.model.js';
import type { ParsedDonorCsvRow } from './csv-import.js';
import { OrganizationMember } from './organization-member.model.js';
import { Organization } from './organization.model.js';

export interface OrganizationRecord {
  id: number;
  slug: string;
  name: string;
  type: OrganizationType;
  description: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  divisionId: number | null;
  districtId: number | null;
  address: string | null;
  status: OrganizationStatus;
  verifiedAt: Date | null;
  createdById: number | null;
}

export interface OrganizationMemberRecord {
  id: number;
  organizationId: number;
  userId: number;
  fullName: string;
  phone: string;
  role: OrganizationMemberRole;
  status: MembershipStatus;
  memberCode: string | null;
  joinedAt: Date | null;
  endorsedAt: Date | null;
  endorsedById: number | null;
}

export interface OrganizationRepository {
  findById(id: number): Promise<OrganizationRecord | null>;
  findBySlug(slug: string): Promise<OrganizationRecord | null>;
  list(type?: OrganizationType): Promise<OrganizationRecord[]>;
  create(
    data: Omit<OrganizationRecord, 'id' | 'status' | 'verifiedAt'>,
    ownerUserId: number,
  ): Promise<OrganizationRecord>;
  listMembers(organizationId: number): Promise<OrganizationMemberRecord[]>;
  upsertMember(data: {
    organizationId: number;
    userId: number;
    role: OrganizationMemberRole;
    memberCode: string | null;
  }): Promise<OrganizationMemberRecord>;
  endorseMember(
    organizationId: number,
    userId: number,
    endorsedById: number,
    at: Date,
  ): Promise<OrganizationMemberRecord | null>;
  importRosterRows(organizationId: number, rows: ParsedDonorCsvRow[]): Promise<number>;
}

function mapOrg(row: Organization): OrganizationRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    slug: plain.slug,
    name: plain.name,
    type: plain.type,
    description: plain.description,
    email: plain.email,
    phone: plain.phone,
    website: plain.website,
    divisionId: plain.divisionId,
    districtId: plain.districtId,
    address: plain.address,
    status: plain.status,
    verifiedAt: plain.verifiedAt,
    createdById: plain.createdById,
  };
}

function mapMember(row: OrganizationMember & { user?: User }): OrganizationMemberRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    organizationId: plain.organizationId,
    userId: plain.userId,
    fullName: row.user?.fullName ?? '',
    phone: row.user?.phone ?? '',
    role: plain.role,
    status: plain.status,
    memberCode: plain.memberCode,
    joinedAt: plain.joinedAt,
    endorsedAt: plain.endorsedAt,
    endorsedById: plain.endorsedById,
  };
}

export class SequelizeOrganizationRepository implements OrganizationRepository {
  async findById(id: number): Promise<OrganizationRecord | null> {
    const row = await Organization.findByPk(id);
    return row ? mapOrg(row) : null;
  }

  async findBySlug(slug: string): Promise<OrganizationRecord | null> {
    const row = await Organization.findOne({ where: { slug } });
    return row ? mapOrg(row) : null;
  }

  async list(type?: OrganizationType): Promise<OrganizationRecord[]> {
    const where: WhereOptions = { status: 'active' };
    if (type) where.type = type;
    const rows = await Organization.findAll({ where, order: [['name', 'ASC']] });
    return rows.map(mapOrg);
  }

  async create(
    data: Omit<OrganizationRecord, 'id' | 'status' | 'verifiedAt'>,
    ownerUserId: number,
  ): Promise<OrganizationRecord> {
    const org = await Organization.create({
      slug: data.slug,
      name: data.name,
      type: data.type,
      description: data.description,
      email: data.email,
      phone: data.phone,
      website: data.website,
      logoKey: null,
      divisionId: data.divisionId,
      districtId: data.districtId,
      address: data.address,
      verifiedAt: null,
      createdById: ownerUserId,
      deletedAt: null,
    });

    await OrganizationMember.create({
      organizationId: org.id,
      userId: ownerUserId,
      role: 'owner',
      status: 'active',
      memberCode: null,
      joinedAt: new Date(),
      endorsedAt: null,
      endorsedById: null,
    });

    return mapOrg(org);
  }

  async listMembers(organizationId: number): Promise<OrganizationMemberRecord[]> {
    const rows = await OrganizationMember.findAll({
      where: { organizationId, status: 'active' },
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
      order: [['createdAt', 'DESC']],
    });
    return rows.map((r) => mapMember(r as OrganizationMember & { user?: User }));
  }

  async upsertMember(data: {
    organizationId: number;
    userId: number;
    role: OrganizationMemberRole;
    memberCode: string | null;
  }): Promise<OrganizationMemberRecord> {
    const existing = await OrganizationMember.findOne({
      where: { organizationId: data.organizationId, userId: data.userId },
    });

    let id: number;
    if (existing) {
      await existing.update({
        role: data.role,
        status: 'active',
        memberCode: data.memberCode,
      });
      id = existing.id;
    } else {
      const created = await OrganizationMember.create({
        organizationId: data.organizationId,
        userId: data.userId,
        role: data.role,
        status: 'active',
        memberCode: data.memberCode,
        joinedAt: new Date(),
        endorsedAt: null,
        endorsedById: null,
      });
      id = created.id;
    }

    const fresh = await OrganizationMember.findByPk(id, {
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    return mapMember(fresh as OrganizationMember & { user?: User });
  }

  async endorseMember(
    organizationId: number,
    userId: number,
    endorsedById: number,
    at: Date,
  ): Promise<OrganizationMemberRecord | null> {
    const member = await OrganizationMember.findOne({
      where: { organizationId, userId, status: 'active' },
      include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
    });
    if (!member) return null;

    await member.update({ endorsedAt: at, endorsedById });
    return mapMember(member as OrganizationMember & { user?: User });
  }

  async importRosterRows(organizationId: number, rows: ParsedDonorCsvRow[]): Promise<number> {
    let imported = 0;
    for (const row of rows) {
      let user = await User.findOne({ where: { phone: row.phone } });
      if (!user) {
        const placeholderHash = await hashPassword(randomBytes(16).toString('hex'), 10);
        user = await User.create({
          fullName: row.fullName,
          phone: row.phone,
          email: row.email,
          passwordHash: placeholderHash,
          phoneVerifiedAt: null,
          emailVerifiedAt: null,
          idVerifiedAt: null,
          lastLoginAt: null,
          suspendedAt: null,
          suspensionReason: null,
          deletedAt: null,
        });
      }

      await this.upsertMember({
        organizationId,
        userId: user.id,
        role: 'member',
        memberCode: row.memberCode,
      });
      imported += 1;
    }
    return imported;
  }
}
