import { NextResponse } from 'next/server';

// Lightweight liveness endpoint for ECS/ALB probes. Deliberately avoids
// React SSR, DB calls, and middleware (not in matcher) so cold responses
// return in milliseconds. Keep this handler minimal.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

export function GET() {
  return NextResponse.json({ status: 'ok' });
}
