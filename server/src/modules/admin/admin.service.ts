import type { AdminRepository, PlatformAnalyticsSnapshot } from './admin.repository.js';

export class AdminService {
  constructor(private readonly repo: AdminRepository) {}

  async getAnalytics(): Promise<PlatformAnalyticsSnapshot> {
    return this.repo.getAnalytics();
  }

  async listAuditLogs(query: {
    action?: string;
    entityType?: string;
    page: number;
    pageSize: number;
  }) {
    const page = await this.repo.listAuditLogs(query);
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
}
