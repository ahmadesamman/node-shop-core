import { z } from 'zod';

export const addToCartSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).optional(),
  quantity: z.number().int().positive().optional(),
});

export const updateCartSchema = z.object({
  itemIdOrIndex: z.union([z.string(), z.number()]),
  quantity: z.number().int().positive(),
});

export const removeCartSchema = z.object({
  itemIdOrIndex: z.union([z.string(), z.number()]),
});

export const purchaseSchema = z.object({
  currency: z.string().optional(),
  idempotencyKey: z.string().optional(),
  shippingAddressId: z.string().min(1).optional(),
  couponCode: z.string().optional(),
});
