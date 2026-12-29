import { z } from 'zod';

const indianPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s\-()]/g, ''))
  .transform((value) => {
    if (value.startsWith('+91')) return value.slice(3);
    if (value.startsWith('91') && value.length === 12) return value.slice(2);
    if (value.startsWith('0') && value.length === 11) return value.slice(1);
    return value;
  })
  .refine((digits) => /^[6-9][0-9]{9}$/.test(digits), 'Enter a valid 10-digit Indian mobile number')
  .transform((digits) => `+91${digits}`);

export const createAddressSchema = {
  body: z.object({
    recipient_name: z.string().trim().min(2, 'Recipient name is required').max(100),
    phone: indianPhoneSchema,
    line1: z.string().trim().min(3, 'Address line 1 is required').max(200),
    line2: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((val) => (val ? val : null)),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    pincode: z
      .string()
      .trim()
      .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian pincode'),
    is_default: z.boolean().optional().default(false),
  }),
};

export const addressIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid address ID'),
  }),
};
