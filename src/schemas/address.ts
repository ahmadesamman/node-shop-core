import { z } from 'zod';

export const createAddressSchema = z.object({
  fullName: z.string().min(1, { message: 'fullName is required' }),
  addressLine1: z.string().min(1, { message: 'addressLine1 is required' }),
  addressLine2: z.string().optional(),
  city: z.string().min(1, { message: 'city is required' }),
  state: z.string().optional().nullable(),
  postalCode: z.string().min(1, { message: 'postalCode is required' }),
  country: z.string().min(1, { message: 'country is required' }),
  phone: z
    .string()
    .optional()
    .refine((v) => !v || v.trim().length > 3, { message: 'phone must be at least 4 chars' }),
});

export const updateAddressSchema = createAddressSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided when updating an address',
  });
