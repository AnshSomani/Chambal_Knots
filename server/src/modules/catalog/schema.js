import { z } from 'zod';

export const listProductsSchema = {
  query: z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(12),
      category: z.string().trim().min(1).max(100).optional(),
      fulfillment_type: z.enum(['READY_TO_SHIP', 'MADE_TO_ORDER']).optional(),
      min_price: z.coerce.number().int().min(0).optional(),
      max_price: z.coerce.number().int().min(0).optional(),
      search: z.string().trim().min(1).max(100).optional(),
      sort: z.enum(['newest', 'price_asc', 'price_desc', 'title_asc']).default('newest'),
    })
    .refine(
      (q) =>
        q.min_price === undefined || q.max_price === undefined || q.min_price <= q.max_price,
      {
        message: 'min_price must be less than or equal to max_price',
        path: ['min_price'],
      },
    ),
};

export const productSlugParamSchema = {
  params: z.object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid product slug'),
  }),
};
