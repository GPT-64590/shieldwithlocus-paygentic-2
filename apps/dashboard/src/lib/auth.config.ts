import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  // Trust X-Forwarded-Host from Locus's edge router. Without this, NextAuth
  // rejects any request whose host header doesn't match AUTH_URL's origin
  // exactly, crashing /api/auth/session with UntrustedHost.
  trustHost: true,
  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: '/login' },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.userId = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token?.userId) session.user.id = token.userId as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
