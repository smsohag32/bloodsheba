import { z } from 'zod';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, INVENTORY_STATUSES } from '../../shared/domain.js';

export const bloodBankIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const inventoryUnitParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
  unitId: z.coerce.number().int().positive(),
});

export const listBloodBanksQuerySchema = z.object({
  divisionId: z.coerce.number().int().positive().optional(),
  districtId: z.coerce.number().int().positive().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(200).optional(),
  isOpen24h: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
});

export const createBloodBankSchema = z.object({
  organizationId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(160),
  licenseNumber: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().toLowerCase().email().max(191).nullable().optional(),
  address: z.string().trim().min(3).max(255),
  divisionId: z.coerce.number().int().positive(),
  districtId: z.coerce.number().int().positive(),
  upazilaId: z.coerce.number().int().positive().nullable().optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  isOpen24h: z.boolean().default(false),
  acceptsEmergency: z.boolean().default(true),
});

export const addInventorySchema = z
  .object({
    bagNumber: z.string().trim().min(2).max(64),
    bloodGroup: z.enum(BLOOD_GROUPS),
    component: z.enum(BLOOD_COMPONENTS),
    quantity: z.coerce.number().int().min(1).max(100).default(1),
    volumeMl: z.coerce.number().int().min(50).max(1000).nullable().optional(),
    collectedAt: z.coerce.date(),
    expiresAt: z.coerce.date(),
    donationLogId: z.coerce.number().int().positive().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((d) => d.expiresAt.getTime() > d.collectedAt.getTime(), {
    path: ['expiresAt'],
    message: 'Expiry date must be after collection date',
  });

export const updateInventorySchema = z.object({
  status: z.enum(INVENTORY_STATUSES).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const issueFefoSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS),
  units: z.coerce.number().int().min(1).max(20).default(1),
  notes: z.string().trim().max(500).optional(),
});

export const transferStockSchema = z.object({
  targetBloodBankId: z.coerce.number().int().positive(),
  unitIds: z.array(z.coerce.number().int().positive()).min(1).max(50),
  notes: z.string().trim().max(500).optional(),
});

export type ListBloodBanksQuery = z.infer<typeof listBloodBanksQuerySchema>;
export type CreateBloodBankInput = z.infer<typeof createBloodBankSchema>;
export type AddInventoryInput = z.infer<typeof addInventorySchema>;
export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>;
export type IssueFefoInput = z.infer<typeof issueFefoSchema>;
export type TransferStockInput = z.infer<typeof transferStockSchema>;
