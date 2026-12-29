import { pool } from '../../config/db.js';
import { invalidateProductCache } from '../../utils/cache.js';
import * as ordersRepo from './repo.js';
import { releaseOrderReservation } from './service.js';

const SWEEPER_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Releases reserved_qty on expired PENDING_PAYMENT orders and transitions them to EXPIRED.
 * Uses FOR UPDATE SKIP LOCKED so concurrent instances never double-release stock.
 */
export async function sweepExpiredReservations() {
  const client = await pool.connect();
  const affectedSlugs = [];
  let expiredCount = 0;

  try {
    await client.query('BEGIN');

    const expiredOrders = await ordersRepo.lockExpiredPendingOrders(client, 50);
    for (const row of expiredOrders) {
      const slugs = await releaseOrderReservation(row.id, client);
      affectedSlugs.push(...slugs);
      await ordersRepo.markOrderStatus(row.id, 'EXPIRED', client);
      expiredCount += 1;
    }

    await client.query('COMMIT');

    if (affectedSlugs.length > 0) {
      await invalidateProductCache(...affectedSlugs);
    }

    if (expiredCount > 0) {
      console.log(`[sweeper] Expired ${expiredCount} reservation(s) and released stock.`);
    }

    return { expiredCount, affectedSlugs: [...new Set(affectedSlugs)] };
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[sweeper] Error sweeping expired reservations:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

export function startReservationSweeper() {
  const timer = setInterval(() => {
    sweepExpiredReservations().catch(() => {
      // Logged inside sweepExpiredReservations
    });
  }, SWEEPER_INTERVAL_MS);

  timer.unref();
  console.log('[sweeper] Expired reservation sweeper started (interval: 5m)');
  return timer;
}
