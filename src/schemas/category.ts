import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1, { message: 'name is required' }),
  slug: z.string().min(1, { message: 'slug is required' }),
  parent: z.string().optional().nullable(),
});

export const addSubcategorySchema = z.object({
  parentId: z.string().min(1, { message: 'parentId is required' }),
  subcategoryId: z.string().min(1, { message: 'subcategoryId is required' }),
});

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided when updating a category',
  });
