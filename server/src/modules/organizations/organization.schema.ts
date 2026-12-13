import { z } from 'zod';
import { ORGANIZATION_MEMBER_ROLES, ORGANIZATION_TYPES } from '../../shared/domain.js';
import { SLUG_PATTERN } from './organization.model.js';

export const createOrganizationSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(80)
    .regex(SLUG_PATTERN, 'Slug must be lowercase letters, numbers, and hyphens'),
  name: z.string().trim().min(2).max(160),
  type: z.enum(ORGANIZATION_TYPES),
  description: z.string().trim().max(2000).nullable().optional(),
  email: z.string().trim().toLowerCase().email().max(191).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  website: z.string().trim().url().max(255).nullable().optional(),
  divisionId: z.coerce.number().int().positive().nullable().optional(),
  districtId: z.coerce.number().int().positive().nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
});

export const orgSlugParamsSchema = z.object({
  slug: z.string().trim().min(3).max(80),
});

export const orgIdParamsSchema = z.object({
  organizationId: z.coerce.number().int().positive(),
});

export const orgMemberParamsSchema = z.object({
  organizationId: z.coerce.number().int().positive(),
  userId: z.coerce.number().int().positive(),
});

export const addMemberSchema = z.object({
  userId: z.coerce.number().int().positive(),
  role: z.enum(ORGANIZATION_MEMBER_ROLES).default('member'),
  memberCode: z.string().trim().max(50).nullable().optional(),
});

export const importDonorsCsvSchema = z.object({
  csv: z.string().min(10, 'CSV content is required').max(500_000),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type ImportDonorsCsvInput = z.infer<typeof importDonorsCsvSchema>;
