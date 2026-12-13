import { z } from 'zod';
import { normalizePhone } from '../../common/phone.js';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  GENDERS,
  REQUEST_STATUSES,
  URGENCY_LEVELS,
} from '../../shared/domain.js';

const contactPhoneSchema = z
  .string()
  .trim()
  .min(8)
  .transform((val, ctx) => {
    const normalized = normalizePhone(val);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid contact phone number' });
      return z.NEVER;
    }
    return normalized;
  });

export const createBloodRequestSchema = z.object({
  patientName: z.string().trim().min(1, 'Patient name is required').max(120),
  patientAge: z.coerce.number().int().min(0).max(130).nullable().optional(),
  patientGender: z.enum(GENDERS).nullable().optional(),
  medicalCondition: z.string().trim().max(255).nullable().optional(),
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS).default('whole_blood'),
  unitsRequired: z.coerce.number().int().min(1).max(20).default(1),
  allowCompatible: z.boolean().default(true),
  hospitalName: z.string().trim().min(2, 'Hospital name is required').max(160),
  bloodBankId: z.coerce.number().int().positive().nullable().optional(),
  hospitalAddress: z.string().trim().max(255).nullable().optional(),
  divisionId: z.coerce.number().int().positive(),
  districtId: z.coerce.number().int().positive(),
  upazilaId: z.coerce.number().int().positive().nullable().optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  urgency: z.enum(URGENCY_LEVELS).default('urgent'),
  requiredBy: z.coerce.date(),
  contactPhone: contactPhoneSchema,
  prescriptionFileKey: z.string().trim().max(255).nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(64).nullable().optional(),
});

export const listRequestsQuerySchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  component: z.enum(BLOOD_COMPONENTS).optional(),
  divisionId: z.coerce.number().int().positive().optional(),
  districtId: z.coerce.number().int().positive().optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  status: z.enum(REQUEST_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const respondToRequestSchema = z.object({
  action: z.enum(['accept', 'decline']),
  etaMinutes: z.coerce.number().int().min(1).max(720).nullable().optional(),
  declineReason: z.string().trim().max(255).nullable().optional(),
});

export const updateResponseStatusSchema = z.object({
  status: z.enum(['on_the_way', 'at_hospital', 'donated', 'cancelled', 'no_show']),
  etaMinutes: z.coerce.number().int().min(1).max(720).nullable().optional(),
});

export const cancelRequestSchema = z.object({
  reason: z.string().trim().min(3).max(255).optional(),
});

export const requestUuidParamsSchema = z.object({
  uuid: z.string().uuid(),
});

export const responseParamsSchema = z.object({
  uuid: z.string().uuid(),
  responseId: z.coerce.number().int().positive(),
});

export type CreateBloodRequestInput = z.infer<typeof createBloodRequestSchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
export type RespondToRequestInput = z.infer<typeof respondToRequestSchema>;
export type UpdateResponseStatusInput = z.infer<typeof updateResponseStatusSchema>;
export type CancelRequestInput = z.infer<typeof cancelRequestSchema>;
