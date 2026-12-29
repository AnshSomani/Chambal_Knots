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

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
    phone: indianPhoneSchema.optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long'),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
    password: z.string().min(1, 'Password is required').max(128),
  }),
};
