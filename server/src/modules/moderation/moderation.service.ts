import { NotFoundError } from '../../common/errors.js';
import type { AuditService } from '../audit/audit.service.js';
import type { ActorContext } from '../blood-banks/blood-bank.service.js';
import type { ModerationRepository, ReportRecord } from './moderation.repository.js';
import type {
  CreateReportInput,
  ListReportsQuery,
  ResolveReportInput,
  SuspendUserInput,
} from './moderation.schema.js';

export class ModerationService {
  constructor(
    private readonly repo: ModerationRepository,
    private readonly audit?: AuditService,
  ) {}

  async createReport(reporterId: number, input: CreateReportInput): Promise<ReportRecord> {
    return this.repo.createReport({
      reporterId,
      reportedUserId: input.reportedUserId ?? null,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      description: input.description ?? null,
    });
  }

  async listReports(query: ListReportsQuery) {
    const page = await this.repo.listReports({
      status: query.status,
      page: query.page,
      pageSize: query.pageSize,
    });
    return {
      items: page.items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: page.total,
        totalPages: Math.max(1, Math.ceil(page.total / query.pageSize)),
      },
    };
  }

  async updateReport(
    actor: ActorContext,
    reportId: number,
    input: ResolveReportInput,
  ): Promise<ReportRecord> {
    const existing = await this.repo.findReportById(reportId);
    if (!existing) {
      throw new NotFoundError('Report not found', 'REPORT_NOT_FOUND');
    }

    const isTerminal = input.status === 'resolved' || input.status === 'dismissed';
    const updated = await this.repo.updateReport(reportId, {
      status: input.status,
      assignedToId: actor.userId,
      ...(isTerminal
        ? {
            resolvedById: actor.userId,
            resolvedAt: new Date(),
            resolutionNote: input.resolutionNote ?? null,
          }
        : {}),
    });

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'moderation.report_updated',
      entityType: 'report',
      entityId: String(reportId),
      changes: { previousStatus: existing.status, newStatus: updated.status },
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      correlationId: actor.requestId,
    });

    return updated;
  }

  async verifyUserId(actor: ActorContext, targetUserId: number): Promise<{ verified: true }> {
    const now = new Date();
    const ok = await this.repo.verifyUserId(targetUserId, now);
    if (!ok) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'moderation.user_id_verified',
      entityType: 'user',
      entityId: String(targetUserId),
      changes: { idVerifiedAt: now.toISOString() },
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      correlationId: actor.requestId,
    });

    return { verified: true };
  }

  async suspendUser(
    actor: ActorContext,
    targetUserId: number,
    input: SuspendUserInput,
  ): Promise<{ suspended: true }> {
    const now = new Date();
    const ok = await this.repo.suspendUser(targetUserId, input.reason, now);
    if (!ok) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    await this.audit?.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'moderation.user_suspended',
      entityType: 'user',
      entityId: String(targetUserId),
      changes: { reason: input.reason },
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      correlationId: actor.requestId,
    });

    return { suspended: true };
  }
}
