import { env } from './config/env.js';
import { closeDb } from './config/db.js';
import { closeRedis } from './config/redis.js';
import { app } from './app.js';
import { startReservationSweeper } from './modules/orders/sweeper.js';

const sweeperTimer = startReservationSweeper();

const server = app.listen(env.PORT, () => {
  console.log(`🧶 Chambal Knots API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[server] Received ${signal}. Shutting down gracefully...`);

  clearInterval(sweeperTimer);

  const forceTimer = setTimeout(() => {
    console.error('[server] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  server.close(async (err) => {
    if (err) {
      console.error('[server] Error closing HTTP server:', err);
    }
    try {
      await Promise.allSettled([closeDb(), closeRedis()]);
      console.log('[server] Connections closed. Bye!');
      process.exit(err ? 1 : 0);
    } catch (closeErr) {
      console.error('[server] Cleanup error:', closeErr);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});
