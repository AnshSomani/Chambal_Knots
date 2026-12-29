import crypto from 'node:crypto';
import { redis } from '../config/redis.js';

export const CATALOG_VERSION_KEY = 'catalog:version';
export const ARTISAN_SETTINGS_KEY = 'artisan:settings';
export const PRODUCT_LIST_TTL_SECONDS = 300;
export const PRODUCT_DETAIL_TTL_SECONDS = 300;
export const CATEGORIES_TTL_SECONDS = 300;
export const ARTISAN_SETTINGS_TTL_SECONDS = 60;

export function productDetailKey(slug) {
  return `product:detail:${slug}`;
}

export function categoriesKey(version) {
  return `catalog:categories:v${version}`;
}

export function productListKey(version, queryHash) {
  return `catalog:products:v${version}:${queryHash}`;
}

/**
 * Deterministic SHA-256 hash of sorted query params (never uses KEYS * or SCAN).
 */
export function hashQuery(params = {}) {
  const sortedEntries = Object.keys(params)
    .sort()
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .map((key) => [key, params[key]]);

  const canonical = JSON.stringify(sortedEntries);
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

export async function getCatalogVersion() {
  try {
    const version = await redis.get(CATALOG_VERSION_KEY);
    return version || '1';
  } catch (err) {
    console.error('[cache] Failed to read catalog version:', err.message);
    return '1';
  }
}

export async function bumpCatalogVersion() {
  try {
    const next = await redis.incr(CATALOG_VERSION_KEY);
    return String(next);
  } catch (err) {
    console.error('[cache] Failed to bump catalog version:', err.message);
    return null;
  }
}

export async function getJson(key) {
  try {
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[cache] Failed to get key "${key}":`, err.message);
    return null;
  }
}

export async function setJson(key, value, ttlSeconds) {
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return true;
  } catch (err) {
    console.error(`[cache] Failed to set key "${key}":`, err.message);
    return false;
  }
}

export async function delKeys(...keys) {
  const filtered = keys.filter(Boolean);
  if (filtered.length === 0) return;
  try {
    await redis.del(...filtered);
  } catch (err) {
    console.error('[cache] Failed to delete keys:', err.message);
  }
}

export async function invalidateProductCache(...slugs) {
  const uniqueDetailKeys = [...new Set(slugs.filter(Boolean))].map(productDetailKey);
  await Promise.allSettled([
    bumpCatalogVersion(),
    uniqueDetailKeys.length > 0 ? delKeys(...uniqueDetailKeys) : Promise.resolve(),
  ]);
}

export async function invalidateStoreStatusCache() {
  await delKeys(ARTISAN_SETTINGS_KEY);
}
