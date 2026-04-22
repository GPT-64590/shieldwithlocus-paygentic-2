import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

/**
 * Shield currently operates as a single shared demo environment — the agent
 * is seeded with one operator workspace monitoring `shield-demo-vulnerable`,
 * and all logged-in users see the same incidents/logs/simulate actions.
 * Wiring an individual user's Locus key would create a second workspace row
 * whose services the dashboard doesn't scope to, producing a dead-end "I
 * connected but nothing changed" UX. Until per-workspace data scoping ships,
 * this endpoint refuses for every account.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  return NextResponse.json(
    {
      error:
        'ShieldWithLocus is currently a shared demo environment. Custom Locus workspace connections ship post-hackathon.',
    },
    { status: 403 },
  );
}
