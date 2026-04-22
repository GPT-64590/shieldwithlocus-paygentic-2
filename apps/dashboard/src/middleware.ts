import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from '@/lib/auth.config';

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isAuthed = !!req.auth;
  const isAppRoute =
    nextUrl.pathname.startsWith('/command-center') ||
    nextUrl.pathname.startsWith('/services') ||
    nextUrl.pathname.startsWith('/incidents') ||
    nextUrl.pathname.startsWith('/settings');

  if (isAppRoute && !isAuthed) {
    const loginUrl = new URL('/login', nextUrl);
    loginUrl.searchParams.set('redirect', nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
