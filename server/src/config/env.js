import 'dotenv/config';
import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z
    .string()
    .min(1)
    .default('http://localhost:5173')
    .refine(
      (value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
          .every((origin) => {
            try {
              const u = new URL(origin);
              return u.protocol === 'http:' || u.protocol === 'https:';
            } catch {
              return false;
            }
          }),
      'CLIENT_URL must be a valid http(s) URL or comma-separated list of URLs',
    ),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (url) => url.startsWith('postgres://') || url.startsWith('postgresql://'),
      'DATABASE_URL must start with postgres:// or postgresql://',
    ),
  REDIS_URL: z
    .string()
    .min(1, 'REDIS_URL is required')
    .refine(
      (url) => url.startsWith('redis://') || url.startsWith('rediss://'),
      'REDIS_URL must start with redis:// or rediss://',
    ),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters long'),

  // Third-party integration keys (validated strictly when their respective features are used/in prod)
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .trim()
      .refine((value) => {
        const displayMatch = value.match(/^[^<>]+<([^<>]+)>$/);
        const email = displayMatch ? displayMatch[1].trim() : value;
        return z.string().email().safeParse(email).success;
      }, 'EMAIL_FROM must be a valid email address or "Name <email@domain>"')
      .optional(),
  ),
});

const rawEnv = {
  ...process.env,
  // Accept CLIENT_URL (primary per GEMINI.md) with fallback to CLIENT_ORIGIN
  CLIENT_URL: process.env.CLIENT_URL || process.env.CLIENT_ORIGIN,
};

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
export const allowedOrigins = Object.freeze(
  env.CLIENT_URL.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);
export const isProd = env.NODE_ENV === 'production';
export const isDev = env.NODE_ENV === 'development';
