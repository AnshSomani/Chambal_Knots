import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, closeDb } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.join(__dirname, 'migrations');

async function runMigrations() {
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((name) => name.endsWith('.sql')).sort();

    if (sqlFiles.length === 0) {
      console.log('[migrate] No .sql migration files found.');
      return;
    }

    const { rows: appliedRows } = await client.query(
      'SELECT filename FROM schema_migrations ORDER BY filename ASC',
    );
    const appliedSet = new Set(appliedRows.map((row) => row.filename));

    let appliedCount = 0;

    for (const filename of sqlFiles) {
      if (appliedSet.has(filename)) {
        console.log(`[migrate] Skipping already applied: ${filename}`);
        continue;
      }

      const fullPath = path.join(migrationsDir, filename);
      const sql = await fs.readFile(fullPath, 'utf8');

      console.log(`[migrate] Applying ${filename}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [filename],
        );
        await client.query('COMMIT');
        appliedCount += 1;
        console.log(`[migrate] Applied ${filename}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${filename} failed: ${err.message}`, { cause: err });
      }
    }

    console.log(`[migrate] Done. Applied ${appliedCount} migration(s).`);
  } finally {
    client.release();
    await closeDb();
  }
}

runMigrations().catch((err) => {
  console.error('[migrate] Fatal error:', err.message);
  process.exit(1);
});
