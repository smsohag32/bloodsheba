import { z } from 'zod';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../../shared/domain.js';

export const logDonationSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS).default('whole_blood'),
  units: z.coerce.number().int().min(1).max(5).default(1),
  volumeMl: z.coerce.number().int().min(100).max(1000).nullable().optional(),
  donatedAt: z.coerce.date(),
  locationName: z.string().trim().max(200).nullable().optional(),
  requestId: z.coerce.number().int().positive().nullable().optional(),
  campId: z.coerce.number().int().positive().nullable().optional(),
  bloodBankId: z.coerce.number().int().positive().nullable().optional(),
  screening: z
    .object({
      hemoglobinOk: z.boolean().optional(),
      bloodPressureOk: z.boolean().optional(),
      weightOk: z.boolean().optional(),
      notes: z.string().trim().max(255).optional(),
    })
    .nullable()
    .optional(),
});

export const verifyDonationSchema = z.object({
  decision: z.enum(['verified', 'rejected']),
});

export const donationIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type LogDonationInput = z.infer<typeof logDonationSchema>;
export type VerifyDonationInput = z.infer<typeof verifyDonationSchema>;
