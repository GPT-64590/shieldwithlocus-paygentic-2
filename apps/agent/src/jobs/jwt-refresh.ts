import { eq } from 'drizzle-orm';
import { encrypt, decrypt } from '@shield/shared';
import { exchangeKeyForJwt } from '@shield/locus-client';
import { workspaces } from '../../../../db/schema.js';
import { db } from '../db.js';
import { env } from '../env.js';

const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function startJwtRefreshLoop(): void {
  runOnce().catch((err) => console.error('[jwt-refresh] initial run failed:', err));
  setInterval(() => {
    runOnce().catch((err) => console.error('[jwt-refresh] run failed:', err));
  }, REFRESH_INTERVAL_MS);
}

async function runOnce(): Promise<void> {
  const rows = await db.select().from(workspaces);
  for (const ws of rows) {
    try {
      const apiKey = decrypt(ws.apiKeyEncrypted, env.ENCRYPTION_KEY);
      const { token, expiresAt } = await exchangeKeyForJwt(env.LOCUS_API_BASE, apiKey);
      await db
        .update(workspaces)
        .set({
          jwtEncrypted: encrypt(token, env.ENCRYPTION_KEY),
          jwtExpiresAt: expiresAt ? new Date(expiresAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          needsReauth: false,
        })
        .where(eq(workspaces.id, ws.id));
    } catch (err) {
      console.error(`[jwt-refresh] workspace ${ws.id} failed:`, err);
      await db.update(workspaces).set({ needsReauth: true }).where(eq(workspaces.id, ws.id));
    }
  }
}
