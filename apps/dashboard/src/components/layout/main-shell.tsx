"use client";

import { Sidebar } from "./sidebar";
import { MobileNavTrigger } from "./mobile-nav-trigger";
import { DemoModeBanner } from "./demo-mode-banner";
import { CommandPalette } from "./command-palette";

export function MainShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-dvh bg-background">
      <div className="flex h-dvh">
        <Sidebar />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <DemoModeBanner />
          <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>
      <MobileNavTrigger />
      <CommandPalette />
    </div>
  );
}
