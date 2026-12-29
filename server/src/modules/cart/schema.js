import { z } from 'zod';

const customNoteSchema = z
  .string()
  .trim()
  .max(500, 'Custom note cannot exceed 500 characters')
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const addCartItemSchema = {
  body: z.object({
    variant_id: z.string().uuid('Invalid variant_id'),
    quantity: z.number().int().min(1).max(20).default(1),
    custom_note: customNoteSchema,
  }),
};

export const updateCartItemSchema = {
  params: z.object({
    variantId: z.string().uuid('Invalid variantId'),
  }),
  body: z
    .object({
      quantity: z.number().int().min(1).max(20).optional(),
      custom_note: customNoteSchema,
    })
    .refine((data) => data.quantity !== undefined || data.custom_note !== undefined, {
      message: 'Provide quantity or custom_note to update',
    }),
};

export const deleteCartItemSchema = {
  params: z.object({
    variantId: z.string().uuid('Invalid variantId'),
  }),
};

export const mergeCartSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          variant_id: z.string().uuid('Invalid variant_id'),
          quantity: z.number().int().min(1).max(20),
          custom_note: customNoteSchema,
        }),
      )
      .max(50),
  }),
};
