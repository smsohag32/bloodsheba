import { Op, Sequelize } from 'sequelize';
import type { BloodGroup } from '../../shared/domain.js';
import { AuditLog } from '../audit/audit-log.model.js';
import { BloodInventory } from '../blood-banks/blood-inventory.model.js';
import { BloodCamp } from '../camps/blood-camp.model.js';
import { DonationLog } from '../donors/donation-log.model.js';
import { DonorProfile } from '../donors/donor-profile.model.js';
import { Report } from '../moderation/report.model.js';
import { NotificationLog } from '../notifications/notification-log.model.js';
import { Organization } from '../organizations/organization.model.js';
import { BloodRequest } from '../requests/blood-request.model.js';
import { User } from '../users/user.model.js';

export interface PlatformAnalyticsSnapshot {
  donors: {
    total: number;
    activeAvailable: number;
    verified: number;
    byBloodGroup: Partial<Record<BloodGroup, number>>;
  };
  requests: {
    total: number;
    open: number;
    fulfilled: number;
  };
  donations: {
    totalVerified: number;
  };
  inventory: {
    availableUnits: number;
  };
  organizations: {
    activeCount: number;
    publishedCamps: number;
  };
  moderation: {
    openReports: number;
  };
  notifications: {
    totalSent: number;
    totalFailed: number;
  };
}

export interface AuditLogView {
  id: number;
  actorId: number | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  changes: Record<string, unknown> | null;
  ipAddress: string | null;
  correlationId: string | null;
  createdAt: Date;
}

export interface AdminRepository {
  getAnalytics(): Promise<PlatformAnalyticsSnapshot>;
  listAuditLogs(filter: {
    action?: string;
    entityType?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: AuditLogView[]; total: number }>;
}

export class SequelizeAdminRepository implements AdminRepository {
  async getAnalytics(): Promise<PlatformAnalyticsSnapshot> {
    const [
      totalDonors,
      activeAvailable,
      verifiedUsers,
      bloodGroupRows,
      totalRequests,
      openRequests,
      fulfilledRequests,
      totalVerifiedDonations,
      availableInventoryUnits,
      activeOrganizations,
      publishedCamps,
      openReports,
      sentNotifications,
      failedNotifications,
    ] = await Promise.all([
      DonorProfile.count(),
      DonorProfile.count({ where: { isAvailable: true, eligibilityStatus: 'eligible' } }),
      User.count({ where: { idVerifiedAt: { [Op.ne]: null } } }),
      DonorProfile.findAll({
        attributes: ['bloodGroup', [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']],
        group: ['bloodGroup'],
        raw: true,
      }) as unknown as Promise<Array<{ bloodGroup: BloodGroup; count: string | number }>>,
      BloodRequest.count(),
      BloodRequest.count({ where: { status: { [Op.in]: ['open', 'donor_assigned'] } } }),
      BloodRequest.count({ where: { status: 'fulfilled' } }),
      DonationLog.count({ where: { verificationStatus: 'verified' } }),
      BloodInventory.sum('quantity', {
        where: { status: 'available', expiresAt: { [Op.gt]: new Date() } },
      }),
      Organization.count({ where: { status: 'active' } }),
      BloodCamp.count({ where: { status: { [Op.in]: ['published', 'ongoing'] } } }),
      Report.count({ where: { status: { [Op.in]: ['open', 'under_review'] } } }),
      NotificationLog.count({ where: { status: { [Op.in]: ['sent', 'delivered'] } } }),
      NotificationLog.count({ where: { status: { [Op.in]: ['failed', 'dead'] } } }),
    ]);

    const byBloodGroup: Partial<Record<BloodGroup, number>> = {};
    for (const row of bloodGroupRows) {
      byBloodGroup[row.bloodGroup] = Number(row.count);
    }

    return {
      donors: {
        total: totalDonors,
        activeAvailable,
        verified: verifiedUsers,
        byBloodGroup,
      },
      requests: {
        total: totalRequests,
        open: openRequests,
        fulfilled: fulfilledRequests,
      },
      donations: {
        totalVerified: totalVerifiedDonations,
      },
      inventory: {
        availableUnits: Number(availableInventoryUnits ?? 0),
      },
      organizations: {
        activeCount: activeOrganizations,
        publishedCamps,
      },
      moderation: {
        openReports,
      },
      notifications: {
        totalSent: sentNotifications,
        totalFailed: failedNotifications,
      },
    };
  }

  async listAuditLogs(filter: {
    action?: string;
    entityType?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: AuditLogView[]; total: number }> {
    const where: Record<string, unknown> = {};
    if (filter.action) where.action = filter.action;
    if (filter.entityType) where.entityType = filter.entityType;

    const { rows, count } = await AuditLog.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: filter.pageSize,
      offset: (filter.page - 1) * filter.pageSize,
    });

    return {
      items: rows.map((row) => {
        const plain = row.get({ plain: true });
        return {
          id: plain.id,
          actorId: plain.actorId,
          actorRole: plain.actorRole,
          action: plain.action,
          entityType: plain.entityType,
          entityId: plain.entityId,
          changes: plain.changes,
          ipAddress: plain.ipAddress,
          correlationId: plain.correlationId,
          createdAt: plain.createdAt,
        };
      }),
      total: count,
    };
  }
}
