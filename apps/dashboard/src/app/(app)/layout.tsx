import { MainShell } from '@/components/layout/main-shell';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <MainShell>{children}</MainShell>;
}
