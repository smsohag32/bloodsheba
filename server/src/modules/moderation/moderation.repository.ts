import { Op, type WhereOptions } from 'sequelize';
import type { ReportReason, ReportStatus, ReportTargetType } from '../../shared/domain.js';
import { RefreshToken } from '../auth/refresh-token.model.js';
import { User } from '../users/user.model.js';
import { Report } from './report.model.js';

export interface ReportRecord {
  id: number;
  reporterId: number | null;
  reportedUserId: number | null;
  targetType: ReportTargetType;
  targetId: number;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  assignedToId: number | null;
  resolvedById: number | null;
  resolutionNote: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
}

export interface ModerationRepository {
  createReport(data: {
    reporterId: number;
    reportedUserId: number | null;
    targetType: ReportTargetType;
    targetId: number;
    reason: ReportReason;
    description: string | null;
  }): Promise<ReportRecord>;
  listReports(filter: {
    status?: ReportStatus;
    page: number;
    pageSize: number;
  }): Promise<{ items: ReportRecord[]; total: number }>;
  findReportById(id: number): Promise<ReportRecord | null>;
  updateReport(
    id: number,
    fields: Partial<{
      status: ReportStatus;
      assignedToId: number | null;
      resolvedById: number | null;
      resolutionNote: string | null;
      resolvedAt: Date | null;
    }>,
  ): Promise<ReportRecord>;
  verifyUserId(userId: number, at: Date): Promise<boolean>;
  suspendUser(userId: number, reason: string, at: Date): Promise<boolean>;
}

function mapReport(row: Report): ReportRecord {
  const plain = row.get({ plain: true });
  return {
    id: plain.id,
    reporterId: plain.reporterId,
    reportedUserId: plain.reportedUserId,
    targetType: plain.targetType,
    targetId: plain.targetId,
    reason: plain.reason,
    description: plain.description,
    status: plain.status,
    assignedToId: plain.assignedToId,
    resolvedById: plain.resolvedById,
    resolutionNote: plain.resolutionNote,
    resolvedAt: plain.resolvedAt,
    createdAt: plain.createdAt,
  };
}

export class SequelizeModerationRepository implements ModerationRepository {
  async createReport(data: {
    reporterId: number;
    reportedUserId: number | null;
    targetType: ReportTargetType;
    targetId: number;
    reason: ReportReason;
    description: string | null;
  }): Promise<ReportRecord> {
    const row = await Report.create({
      reporterId: data.reporterId,
      reportedUserId: data.reportedUserId,
      targetType: data.targetType,
      targetId: data.targetId,
      reason: data.reason,
      description: data.description,
      assignedToId: null,
      resolvedById: null,
      resolutionNote: null,
      resolvedAt: null,
    });
    return mapReport(row);
  }

  async listReports(filter: {
    status?: ReportStatus;
    page: number;
    pageSize: number;
  }): Promise<{ items: ReportRecord[]; total: number }> {
    const where: WhereOptions = {};
    if (filter.status) where.status = filter.status;
    const { rows, count } = await Report.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: filter.pageSize,
      offset: (filter.page - 1) * filter.pageSize,
    });
    return { items: rows.map(mapReport), total: count };
  }

  async findReportById(id: number): Promise<ReportRecord | null> {
    const row = await Report.findByPk(id);
    return row ? mapReport(row) : null;
  }

  async updateReport(
    id: number,
    fields: Partial<{
      status: ReportStatus;
      assignedToId: number | null;
      resolvedById: number | null;
      resolutionNote: string | null;
      resolvedAt: Date | null;
    }>,
  ): Promise<ReportRecord> {
    await Report.update(fields, { where: { id } });
    const fresh = await Report.findByPk(id);
    return mapReport(fresh!);
  }

  async verifyUserId(userId: number, at: Date): Promise<boolean> {
    const [affected] = await User.update({ idVerifiedAt: at }, { where: { id: userId } });
    return affected > 0;
  }

  async suspendUser(userId: number, reason: string, at: Date): Promise<boolean> {
    const [affected] = await User.update(
      { status: 'suspended', suspendedAt: at, suspensionReason: reason },
      { where: { id: userId } },
    );
    if (affected > 0) {
      await RefreshToken.update(
        { revokedAt: at },
        { where: { userId, revokedAt: { [Op.is]: null } } },
      );
    }
    return affected > 0;
  }
}
