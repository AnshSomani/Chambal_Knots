import { redis } from '../config/redis.js';

// Atomic fixed-window counter: increments key and sets TTL on first hit (or if missing)
const FIXED_WINDOW_LUA = `
local current = redis.call('INCR', KEYS[1])
local ttl = redis.call('TTL', KEYS[1])
if current == 1 or ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

function getClientIp(req) {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

/**
 * Creates a Redis-backed fixed-window rate limiter middleware.
 * Key format: rl:{ip}:{routeGroup}
 */
export function createRateLimiter({
  routeGroup,
  limit,
  windowSeconds = 60,
  skip,
  message = 'Too many requests. Please try again shortly.',
}) {
  return async function rateLimitMiddleware(req, res, next) {
    if (skip && skip(req)) {
      return next();
    }

    const ip = getClientIp(req);
    const key = `rl:${ip}:${routeGroup}`;

    try {
      const [countRaw, ttlRaw] = await redis.eval(FIXED_WINDOW_LUA, 1, key, windowSeconds);
      const count = Number(countRaw);
      const ttl = Math.max(1, Number(ttlRaw));
      const remaining = Math.max(0, limit - count);

      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', String(remaining));

      if (count > limit) {
        res.setHeader('Retry-After', String(ttl));
        return res.status(429).json({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message,
            details: { retryAfterSeconds: ttl },
          },
        });
      }

      return next();
    } catch (err) {
      // Fail open so transient Redis outages don't take down the storefront API
      console.error(`[rateLimit:${routeGroup}] Redis error (failing open):`, err.message);
      return next();
    }
  };
}

export const globalRateLimiter = createRateLimiter({
  routeGroup: 'global',
  limit: 120,
  windowSeconds: 60,
  skip: (req) => req.path === '/health' || req.originalUrl.startsWith('/api/health') || req.originalUrl.startsWith('/api/webhooks/'),
});

export const authRateLimiter = createRateLimiter({
  routeGroup: 'auth',
  limit: 10,
  windowSeconds: 60,
  message: 'Too many authentication attempts. Please wait a minute and try again.',
});

export const checkoutRateLimiter = createRateLimiter({
  routeGroup: 'checkout',
  limit: 20,
  windowSeconds: 60,
  message: 'Too many checkout requests. Please wait a minute and try again.',
});
