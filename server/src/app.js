import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { allowedOrigins, env } from './config/env.js';
import { checkDbHealth } from './config/db.js';
import { checkRedisHealth } from './config/redis.js';
import { asyncHandler } from './utils/asyncHandler.js';
import { globalRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/routes.js';
import { addressesRouter } from './modules/addresses/routes.js';
import { catalogRouter } from './modules/catalog/routes.js';
import { cartRouter } from './modules/cart/routes.js';
import { ordersRouter } from './modules/orders/routes.js';
import { webhooksRouter } from './modules/webhooks/routes.js';
import { adminRouter } from './modules/admin/routes.js';

export const app = express();

// Trust the first proxy hop (e.g. Render) so req.ip reflects the real client IP for rate limiting
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (no Origin header, e.g. curl/webhooks) and allowlisted origins
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(cookieParser());

// IMPORTANT: Mount raw body parser for Razorpay webhooks BEFORE express.json()
// so HMAC-SHA256 signature verification sees the exact unparsed byte payload.
app.use(
  '/api/webhooks',
  express.raw({ type: 'application/json', limit: '1mb' }),
  webhooksRouter,
);

app.use(express.json({ limit: '1mb' }));

// Global rate limiter (120 req/min per IP; skips /api/health and /api/webhooks/*)
app.use('/api', globalRateLimiter);

app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    const [dbResult, redisResult] = await Promise.allSettled([
      checkDbHealth(),
      checkRedisHealth(),
    ]);

    const database =
      dbResult.status === 'fulfilled'
        ? dbResult.value
        : { status: 'down', error: dbResult.reason?.message || 'Database check failed' };

    const redis =
      redisResult.status === 'fulfilled'
        ? redisResult.value
        : { status: 'down', error: redisResult.reason?.message || 'Redis check failed' };

    const isHealthy = database.status === 'up' && redis.status === 'up';

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'degraded',
      service: 'chambal-knots-api',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        database,
        redis,
      },
    });
  }),
);

app.use('/api/auth', authRouter);
app.use('/api/addresses', addressesRouter);
app.use('/api', catalogRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin', adminRouter);

app.use(notFoundHandler);
app.use(errorHandler);
