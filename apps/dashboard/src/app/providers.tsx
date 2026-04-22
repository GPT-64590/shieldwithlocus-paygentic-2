'use client';
import { SessionProvider } from 'next-auth/react';
import { Toaster } from 'sonner';
import { SidebarProvider } from '@/contexts/sidebar-context';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SidebarProvider>{children}</SidebarProvider>
      <Toaster position="top-right" theme="dark" />
    </SessionProvider>
  );
}
