import { ConflictError, NotFoundError } from '../../common/errors.js';
import { maskPhone } from '../../common/phone.js';
import type { OrganizationType } from '../../shared/domain.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import { parseDonorCsv } from './csv-import.js';
import type {
  OrganizationMemberRecord,
  OrganizationRecord,
  OrganizationRepository,
} from './organization.repository.js';
import type {
  AddMemberInput,
  CreateOrganizationInput,
  ImportDonorsCsvInput,
} from './organization.schema.js';

export class OrganizationService {
  constructor(
    private readonly repo: OrganizationRepository,
    private readonly audit?: AuditService,
  ) {}

  async list(type?: OrganizationType): Promise<OrganizationRecord[]> {
    return this.repo.list(type);
  }

  async getBySlug(slug: string): Promise<OrganizationRecord> {
    const org = await this.repo.findBySlug(slug.toLowerCase());
    if (!org) {
      throw new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND');
    }
    return org;
  }

  async create(actor: ActorContext, input: CreateOrganizationInput): Promise<OrganizationRecord> {
    const existing = await this.repo.findBySlug(input.slug);
    if (existing) {
      throw new ConflictError('Organization URL slug is already taken', 'SLUG_TAKEN');
    }

    const created = await this.repo.create(
      {
        slug: input.slug,
        name: input.name,
        type: input.type,
        description: input.description ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        website: input.website ?? null,
        divisionId: input.divisionId ?? null,
        districtId: input.districtId ?? null,
        address: input.address ?? null,
        createdById: actor.userId,
      },
      actor.userId,
    );

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'organization.created',
      entityType: 'organization',
      entityId: String(created.id),
      changes: { slug: created.slug, type: created.type },
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      correlationId: actor.requestId,
    });

    return created;
  }

  async listMembers(organizationId: number) {
    const members = await this.repo.listMembers(organizationId);
    return members.map((m) => ({
      ...m,
      phone: maskPhone(m.phone),
    }));
  }

  async addMember(
    actor: ActorContext,
    organizationId: number,
    input: AddMemberInput,
  ): Promise<OrganizationMemberRecord> {
    const member = await this.repo.upsertMember({
      organizationId,
      userId: input.userId,
      role: input.role,
      memberCode: input.memberCode ?? null,
    });

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'organization.member_added',
      entityType: 'organization',
      entityId: String(organizationId),
      changes: { targetUserId: input.userId, role: input.role },
      correlationId: actor.requestId,
    });

    return { ...member, phone: maskPhone(member.phone) };
  }

  async endorseMember(actor: ActorContext, organizationId: number, userId: number) {
    const endorsed = await this.repo.endorseMember(organizationId, userId, actor.userId, new Date());
    if (!endorsed) {
      throw new NotFoundError('Organization member not found', 'MEMBER_NOT_FOUND');
    }

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'organization.member_endorsed',
      entityType: 'organization',
      entityId: String(organizationId),
      changes: { targetUserId: userId },
      correlationId: actor.requestId,
    });

    return { ...endorsed, phone: maskPhone(endorsed.phone) };
  }

  async importDonorsCsv(
    actor: ActorContext,
    organizationId: number,
    input: ImportDonorsCsvInput,
  ) {
    const existingMembers = await this.repo.listMembers(organizationId);
    const existingPhones = new Set(existingMembers.map((m) => m.phone));

    const parsed = parseDonorCsv(input.csv, existingPhones);
    const importedCount =
      parsed.validRows.length > 0
        ? await this.repo.importRosterRows(organizationId, parsed.validRows)
        : 0;

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'organization.csv_imported',
      entityType: 'organization',
      entityId: String(organizationId),
      changes: {
        totalRows: parsed.totalRows,
        importedCount,
        duplicateCount: parsed.duplicateRows.length,
        errorCount: parsed.errors.length,
      },
      correlationId: actor.requestId,
    });

    return {
      totalRows: parsed.totalRows,
      importedCount,
      duplicateCount: parsed.duplicateRows.length,
      errorCount: parsed.errors.length,
      duplicates: parsed.duplicateRows,
      errors: parsed.errors,
    };
  }
}
