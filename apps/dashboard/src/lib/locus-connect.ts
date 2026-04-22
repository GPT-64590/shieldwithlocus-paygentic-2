import { exchangeKeyForJwt, whoami } from '@shield/locus-client';
import { encrypt } from '@shield/shared';
import { db } from './db';
import { env } from './env';
import { workspaces } from '@db/schema';
import { eq } from 'drizzle-orm';

export async function connectLocusWorkspace(args: {
  userId: string;
  apiKey: string;
}) {
  const { token, expiresAt } = await exchangeKeyForJwt(env.LOCUS_API_BASE, args.apiKey);
  const who = await whoami(env.LOCUS_API_BASE, token);

  const apiKeyEncrypted = encrypt(args.apiKey, env.ENCRYPTION_KEY);
  const jwtEncrypted = encrypt(token, env.ENCRYPTION_KEY);
  const jwtExpiresAt = expiresAt
    ? new Date(expiresAt)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  // Check for existing workspace — replace keys if present
  const existing = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.userId, args.userId));

  if (existing[0]) {
    await db
      .update(workspaces)
      .set({
        apiKeyEncrypted,
        jwtEncrypted,
        jwtExpiresAt,
        locusWorkspaceId: who.workspaceId,
        locusEmail: who.email,
        needsReauth: false,
      })
      .where(eq(workspaces.id, existing[0].id));
    return existing[0].id;
  }

  const [row] = await db
    .insert(workspaces)
    .values({
      userId: args.userId,
      locusWorkspaceId: who.workspaceId,
      locusEmail: who.email,
      apiKeyEncrypted,
      jwtEncrypted,
      jwtExpiresAt,
    })
    .returning({ id: workspaces.id });

  return row!.id;
}
