import { z } from 'zod';
import { REPORT_REASONS, REPORT_STATUSES, REPORT_TARGET_TYPES } from '../../shared/domain.js';

export const createReportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.coerce.number().int().positive(),
  reportedUserId: z.coerce.number().int().positive().nullable().optional(),
  reason: z.enum(REPORT_REASONS),
  description: z.string().trim().max(2000).nullable().optional(),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const reportIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const resolveReportSchema = z.object({
  status: z.enum(['under_review', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(1000).nullable().optional(),
});

export const userIdParamsSchema = z.object({
  userId: z.coerce.number().int().positive(),
});

export const suspendUserSchema = z.object({
  reason: z.string().trim().min(5, 'Suspension reason is required').max(500),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ListReportsQuery = z.infer<typeof listReportsQuerySchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type SuspendUserInput = z.infer<typeof suspendUserSchema>;
