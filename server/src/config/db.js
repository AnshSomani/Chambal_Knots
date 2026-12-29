import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

function resolveSslConfig(databaseUrl) {
  try {
    const parsedUrl = new URL(databaseUrl);
    const sslMode = parsedUrl.searchParams.get('sslmode');
    const isNeon = parsedUrl.hostname.includes('neon.tech');
    if (sslMode === 'disable') return false;
    if (sslMode === 'require' || isNeon) {
      return { rejectUnauthorized: false };
    }
    return false;
  } catch {
    return false;
  }
}

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Neon serverless free-tier / scale-to-zero friendly settings
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: resolveSslConfig(env.DATABASE_URL),
});

pool.on('error', (err) => {
  console.error('[db] Unexpected error on idle PostgreSQL client:', err.message);
});

export async function query(text, params) {
  return pool.query(text, params);
}

export async function checkDbHealth() {
  const start = Date.now();
  await pool.query('SELECT 1 AS ok');
  return { status: 'up', latencyMs: Date.now() - start };
}

export async function closeDb() {
  await pool.end();
}
