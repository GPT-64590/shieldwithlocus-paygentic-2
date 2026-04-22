import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SCANNER = /^\/(?:\.env|\.git\/config|wp-admin|wp-login\.php|phpmyadmin|phpMyAdmin|actuator|actuator\/env|\.aws\/credentials|config\.json|admin|admin\.php|debug)(\/|$|\?)/;

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  if (SCANNER.test(path)) {
    // Scanner paths get logged as 404 so Shield's detector sees the recon pattern.
    console.log(`GET ${path} 404`);
    return new NextResponse('Not found', { status: 404 });
  }

  // Baseline access log for every other request (health probes, normal app
  // traffic, attack payloads that aren't scanner paths). Gives the demo
  // terminal always-on noise so the attack bursts visibly stand out.
  console.log(`${req.method} ${path}`);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
