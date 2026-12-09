import { z } from 'zod';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, GENDERS } from '../../shared/domain.js';

const queryBoolean = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

export const upsertDonorProfileSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  gender: z.enum(GENDERS).nullable().optional(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
    .nullable()
    .optional(),
  weightKg: z.coerce.number().min(20).max(300).nullable().optional(),
  divisionId: z.coerce.number().int().positive(),
  districtId: z.coerce.number().int().positive(),
  upazilaId: z.coerce.number().int().positive().nullable().optional(),
  addressLine: z.string().trim().max(255).nullable().optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  isAvailable: z.boolean().optional(),
  showOnMap: z.boolean().optional(),
  allowEmergencySms: z.boolean().optional(),
});

export const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  showOnMap: z.boolean().optional(),
  allowEmergencySms: z.boolean().optional(),
  deferralUntil: z.coerce.date().nullable().optional(),
  deferralReason: z.string().trim().max(255).nullable().optional(),
});

export const ALLOWED_SEARCH_RADII = [5, 10, 25, 50] as const;

export const donorSearchQuerySchema = z
  .object({
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    component: z.enum(BLOOD_COMPONENTS).default('whole_blood'),
    includeCompatible: queryBoolean.default(false),
    divisionId: z.coerce.number().int().positive().optional(),
    districtId: z.coerce.number().int().positive().optional(),
    upazilaId: z.coerce.number().int().positive().optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce
      .number()
      .refine((v): v is (typeof ALLOWED_SEARCH_RADII)[number] =>
        (ALLOWED_SEARCH_RADII as readonly number[]).includes(v),
      { message: 'radiusKm must be one of 5, 10, 25, or 50' })
      .optional(),
    availableOnly: queryBoolean.default(true),
    eligibleOnly: queryBoolean.default(true),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine(
    (q) =>
      (q.lat === undefined && q.lng === undefined) ||
      (q.lat !== undefined && q.lng !== undefined),
    {
      message: 'Both lat and lng must be provided together for radius search',
      path: ['lat'],
    },
  );

export const compatibilityQuerySchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS).default('whole_blood'),
  includeCompatible: queryBoolean.default(true),
});

export type UpsertDonorProfileInput = z.infer<typeof upsertDonorProfileSchema>;
export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilitySchema>;
export type DonorSearchQuery = z.infer<typeof donorSearchQuerySchema>;
export type CompatibilityQuery = z.infer<typeof compatibilityQuerySchema>;
