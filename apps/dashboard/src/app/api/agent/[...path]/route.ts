/**
 * Transparent proxy to the shield-agent HTTP API.
 * All methods proxied; SSE streams are piped through.
 * Auth is verified via the dashboard session.
 */
import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { env } from '@/lib/env';

async function handler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const joinedPath = path.join('/');
  const isDemoPath =
    joinedPath.startsWith('api/demo/') ||
    joinedPath === 'api/stream' ||
    joinedPath === 'api/logs/recent' ||
    joinedPath === 'api/incidents' ||
    joinedPath.startsWith('api/incidents/');

  if (!isDemoPath) {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
  }

  const agentBase = env.AGENT_INTERNAL_URL.replace(/\/$/, '');
  const agentPath = '/' + joinedPath;
  const search = req.nextUrl.search;
  const agentUrl = `${agentBase}${agentPath}${search}`;

  // For SSE (EventSource), pipe directly
  const headers = new Headers();
  req.headers.forEach((v, k) => {
    if (k.toLowerCase() !== 'host') headers.set(k, v);
  });

  const body = req.method !== 'GET' && req.method !== 'HEAD' ? req.body : undefined;

  const upstream = await fetch(agentUrl, {
    method: req.method,
    headers,
    body,
    // @ts-expect-error Node.js fetch supports duplex
    duplex: 'half',
  });

  const respHeaders = new Headers();
  upstream.headers.forEach((v, k) => respHeaders.set(k, v));

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
