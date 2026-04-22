"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type SidebarContextValue = {
  pinned: boolean;
  togglePinned: () => void;
  setPinned: (v: boolean) => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

const STORAGE_KEY = "shield.sidebar.pinned";

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [pinned, setPinnedState] = useState(false);

  useEffect(() => {
    const raw =
      typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw === "1") setPinnedState(true);
  }, []);

  const togglePinned = useCallback(() => {
    setPinnedState((p) => {
      const next = !p;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  const setPinned = useCallback((v: boolean) => {
    setPinnedState(v);
    try {
      window.localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    } catch {}
  }, []);

  return (
    <SidebarContext.Provider value={{ pinned, togglePinned, setPinned }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar must be used inside <SidebarProvider>");
  return ctx;
}
