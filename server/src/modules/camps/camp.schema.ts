import { z } from 'zod';
import { CAMP_STATUSES } from '../../shared/domain.js';

export const createCampSchema = z
  .object({
    organizationId: z.coerce.number().int().positive(),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).nullable().optional(),
    venueName: z.string().trim().min(2).max(160),
    address: z.string().trim().max(255).nullable().optional(),
    divisionId: z.coerce.number().int().positive(),
    districtId: z.coerce.number().int().positive(),
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    targetDonors: z.coerce.number().int().min(1).max(50000).nullable().optional(),
  })
  .refine((d) => d.endsAt.getTime() > d.startsAt.getTime(), {
    path: ['endsAt'],
    message: 'End time must be after start time',
  });

export const campUuidParamsSchema = z.object({
  uuid: z.string().uuid(),
});

export const updateCampStatusSchema = z.object({
  status: z.enum(CAMP_STATUSES),
});

export const campCheckinSchema = z.object({
  checkinToken: z.string().uuid(),
});

export type CreateCampInput = z.infer<typeof createCampSchema>;
export type UpdateCampStatusInput = z.infer<typeof updateCampStatusSchema>;
export type CampCheckinInput = z.infer<typeof campCheckinSchema>;
