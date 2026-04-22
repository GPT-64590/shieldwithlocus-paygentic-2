import { NextResponse } from 'next/server';

// Lightweight liveness endpoint for ECS/ALB probes. See dashboard counterpart.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

export function GET() {
  return NextResponse.json({ status: 'ok' });
}
