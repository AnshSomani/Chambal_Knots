import Redis from 'ioredis';
import { env } from './env.js';

const usesTls = env.REDIS_URL.startsWith('rediss://');

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  connectTimeout: 10000,
  retryStrategy(times) {
    if (times > 10) return null;
    return Math.min(times * 200, 3000);
  },
  ...(usesTls ? { tls: {} } : {}),
});

redis.on('connect', () => {
  console.log('[redis] Connected');
});

redis.on('error', (err) => {
  console.error('[redis] Error:', err.message);
});

export async function checkRedisHealth() {
  const start = Date.now();
  const pong = await redis.ping();
  if (pong !== 'PONG') {
    throw new Error(`Unexpected Redis PING response: ${pong}`);
  }
  return { status: 'up', latencyMs: Date.now() - start };
}

export async function closeRedis() {
  if (redis.status === 'end') return;
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}
