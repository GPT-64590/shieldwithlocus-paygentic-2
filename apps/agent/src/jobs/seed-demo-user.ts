import { sql } from 'drizzle-orm';
import { users } from '../../../../db/schema.js';
import { db } from '../db.js';

/**
 * Seed the public demo account on first boot. Idempotent via email UNIQUE.
 *
 * Credentials:
 *   email:    demo@shieldwithlocus.local
 *   password: demo1234  (hash below)
 *
 * The password is already hardcoded client-side in login-form.tsx's
 * "Use demo account" button — storing the bcrypt hash here is no additional
 * exposure. NextAuth + bcryptjs compare the plaintext from the form against
 * this hash at sign-in.
 */
const DEMO_EMAIL = 'demo@shieldwithlocus.local';
// bcryptjs hash of "demo1234" (cost=10). Any bcrypt implementation verifies it.
const DEMO_PASSWORD_HASH = '$2a$10$GgTT1nxQqTFVVvmY0YC92umIFNJVh84sP/IJbCUl1GugKoQYpEeMG';

export async function seedDemoUser(): Promise<void> {
  try {
    const result = await db
      .insert(users)
      .values({
        email: DEMO_EMAIL,
        passwordHash: DEMO_PASSWORD_HASH,
      })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });

    if (result.length > 0) {
      console.log(`[seed] demo user created: ${DEMO_EMAIL}`);
    } else {
      // Already exists — also repair the hash in case an earlier hand-seeded
      // user has a stale/unknown hash from a prior environment.
      await db
        .update(users)
        .set({ passwordHash: DEMO_PASSWORD_HASH })
        .where(sql`${users.email} = ${DEMO_EMAIL}`);
      console.log(`[seed] demo user already present; password hash refreshed`);
    }
  } catch (err) {
    console.warn('[seed] demo user seed failed:', (err as Error).message);
  }
}
