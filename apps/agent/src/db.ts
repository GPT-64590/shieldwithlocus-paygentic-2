import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { env } from './env.js';

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });
export const db = drizzle(pool);
export { pool };

// Runs drizzle migrations idempotently. Callers await this once at bootstrap.
// Path is resolved from the repo root at runtime (tsx) — agent starts via
// `npx tsx apps/agent/src/index.ts` with cwd=/repo, so db/migrations is visible.
export async function runMigrations(): Promise<void> {
  const folder = process.env.MIGRATIONS_FOLDER ?? 'db/migrations';
  console.log(`[agent] running migrations from ${folder}`);
  await migrate(db, { migrationsFolder: folder });
  console.log('[agent] migrations complete');
}
