import { z } from 'zod';

export const variantSchema = z.object({
  color: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  sku: z.string().optional().nullable(),
  price: z.number().nonnegative({ message: 'price must be >= 0' }).optional().nullable(),
  stock: z.number().int().nonnegative({ message: 'stock must be >= 0' }).optional().nullable(),
  images: z.array(z.string().min(1)).optional().nullable(),
  metadata: z.record(z.string(), z.any()).optional().nullable(),
});

export const createProductSchema = z.object({
  name: z.string().min(1, { message: 'name is required' }),
  slug: z.string().min(1, { message: 'slug is required' }),
  basePrice: z.number().nonnegative({ message: 'basePrice must be >= 0' }),
  description: z.string().optional().nullable(),
  sku: z.string().optional().nullable(),
  categories: z.array(z.string().min(1)).optional().nullable(),
  images: z.array(z.string().min(1)).optional().nullable(),
  tags: z.array(z.string().min(1)).optional().nullable(),
  attributes: z.record(z.string(), z.any()).optional().nullable(),
  variants: z.array(variantSchema).optional().nullable(),
  archived: z.boolean().optional(),
});

export const updateProductSchema = createProductSchema
  .partial({})
  .extend({
    variants: z.array(variantSchema.partial()).optional().nullable(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided when updating a product',
  });
