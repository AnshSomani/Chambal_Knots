import { z } from 'zod';

const checkoutItemSchema = z.object({
  variant_id: z.string().uuid('Invalid variant_id'),
  quantity: z.number().int().min(1).max(20),
  custom_note: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const checkoutSchema = {
  body: z.object({
    address_id: z.string().uuid('Invalid address_id'),
    items: z.array(checkoutItemSchema).min(1, 'At least one item is required').max(50),
  }),
};

export const verifyPaymentSchema = {
  body: z.object({
    order_id: z.string().uuid('Invalid order_id'),
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
  }),
};

export const orderIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid order ID'),
  }),
};
