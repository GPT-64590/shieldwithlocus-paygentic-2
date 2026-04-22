import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://shield:shield_local_dev@localhost:5433/shieldwithlocus';

const pool = new pg.Pool({ connectionString: DATABASE_URL });
const db = drizzle(pool);

async function run() {
  console.log('Running migrations against', DATABASE_URL.replace(/:[^:@]+@/, ':***@'));
  await migrate(db, { migrationsFolder: './db/migrations' });
  console.log('Migrations complete.');
  await pool.end();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
