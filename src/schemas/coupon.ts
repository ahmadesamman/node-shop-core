import { z } from 'zod';

export const createCouponSchema = z.object({
  code: z.string().min(1),
  discount: z.number().min(0),
  expiresAt: z.string().optional(),
  maxUses: z.number().int().min(1).optional(),
  active: z.boolean().optional(),
});

export const updateCouponSchema = z.object({
  discount: z.number().min(0).optional(),
  expiresAt: z.string().optional(),
  maxUses: z.number().int().min(1).optional(),
  active: z.boolean().optional(),
});
