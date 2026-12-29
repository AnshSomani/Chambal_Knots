import { z } from 'zod';
import { ALLOWED_FOLDER_REGEX, DEFAULT_UPLOAD_FOLDER } from '../../utils/cloudinary.js';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const imageItemSchema = z.object({
  url: z
    .string()
    .trim()
    .url('Image URL must be a valid URL')
    .refine((value) => value.startsWith('https://'), 'Image URL must use https://'),
  public_id: z.string().trim().min(1).max(255).optional(),
  alt: z.string().trim().max(200).optional(),
});

const variantInputSchema = z.object({
  sku: z.string().trim().min(2).max(80),
  color: z.string().trim().min(1).max(60),
  size: z.string().trim().min(1).max(60).default('Standard'),
  price_paise: z.number().int().positive('price_paise must be a positive integer'),
  stock_qty: z.number().int().min(0, 'stock_qty cannot be negative').default(0),
});

export const signUploadSchema = {
  body: z.object({
    folder: z
      .string()
      .trim()
      .default(DEFAULT_UPLOAD_FOLDER)
      .refine(
        (value) => ALLOWED_FOLDER_REGEX.test(value),
        'Folder must match ^chambal-knots(/[a-zA-Z0-9_-]+)*$ with no traversal segments',
      ),
  }),
};

export const createProductSchema = {
  body: z.object({
    category_id: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(2).max(160).regex(slugRegex, 'Invalid slug format').optional(),
    description: z.string().trim().min(5).max(4000),
    care_instructions: z.string().trim().max(2000).nullable().optional(),
    fulfillment_type: z.enum(['READY_TO_SHIP', 'MADE_TO_ORDER']),
    lead_time_days: z.number().int().min(1).max(120).default(2),
    base_price_paise: z.number().int().positive('base_price_paise must be a positive integer'),
    images: z.array(imageItemSchema).max(12).default([]),
    is_active: z.boolean().default(true),
    variants: z.array(variantInputSchema).max(50).default([]),
  }),
};

export const updateProductSchema = {
  params: z.object({
    id: z.string().uuid('Invalid product ID'),
  }),
  body: z
    .object({
      category_id: z.string().uuid().nullable().optional(),
      title: z.string().trim().min(2).max(160).optional(),
      slug: z.string().trim().min(2).max(160).regex(slugRegex, 'Invalid slug format').optional(),
      description: z.string().trim().min(5).max(4000).optional(),
      care_instructions: z.string().trim().max(2000).nullable().optional(),
      fulfillment_type: z.enum(['READY_TO_SHIP', 'MADE_TO_ORDER']).optional(),
      lead_time_days: z.number().int().min(1).max(120).optional(),
      base_price_paise: z.number().int().positive().optional(),
      images: z.array(imageItemSchema).max(12).optional(),
      is_active: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const deleteProductSchema = {
  params: z.object({
    id: z.string().uuid('Invalid product ID'),
  }),
  query: z.object({
    hard: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  }),
};

export const createVariantSchema = {
  params: z.object({
    productId: z.string().uuid('Invalid product ID'),
  }),
  body: variantInputSchema,
};

export const updateVariantSchema = {
  params: z.object({
    variantId: z.string().uuid('Invalid variant ID'),
  }),
  body: z
    .object({
      sku: z.string().trim().min(2).max(80).optional(),
      color: z.string().trim().min(1).max(60).optional(),
      size: z.string().trim().min(1).max(60).optional(),
      price_paise: z.number().int().positive().optional(),
      stock_qty: z.number().int().min(0).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const deleteVariantSchema = {
  params: z.object({
    variantId: z.string().uuid('Invalid variant ID'),
  }),
};

export const listAdminOrdersSchema = {
  query: z.object({
    status: z
      .enum([
        'PENDING_PAYMENT',
        'PAID',
        'CRAFTING',
        'PACKED',
        'SHIPPED',
        'DELIVERED',
        'CANCELLED',
        'EXPIRED',
        'REFUNDED',
      ])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
};

export const updateOrderStatusSchema = {
  params: z.object({
    id: z.string().uuid('Invalid order ID'),
  }),
  body: z.object({
    status: z.enum([
      'PAID',
      'CRAFTING',
      'PACKED',
      'SHIPPED',
      'DELIVERED',
      'CANCELLED',
      'REFUNDED',
    ]),
    courier_name: z.string().trim().min(2).max(100).optional(),
    tracking_number: z.string().trim().min(3).max(120).optional(),
  }),
};

export const updateSettingsSchema = {
  body: z
    .object({
      is_accepting_orders: z.boolean().optional(),
      pause_message: z.string().trim().max(300).nullable().optional(),
      max_active_mto_orders: z.number().int().min(0).max(500).optional(),
      free_shipping_threshold_paise: z.number().int().min(0).optional(),
      flat_shipping_paise: z.number().int().min(0).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one setting field must be provided',
    }),
};
