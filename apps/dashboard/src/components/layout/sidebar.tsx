"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  LayoutGrid,
  Settings,
  LogOut,
  Pin,
  PinOff,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/contexts/sidebar-context";
import { ShieldMark } from "@/components/ui/shield-wordmark";
import { LocusWordmark } from "@/components/ui/locus-wordmark";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NavItem = { href: string; label: string; icon: LucideIcon };
type NavSection = { title: string; items: NavItem[] };

const navSections: NavSection[] = [
  {
    title: "Monitor",
    items: [
      { href: "/command-center", label: "Command Center", icon: Activity },
      { href: "/incidents", label: "Incidents", icon: AlertTriangle },
      { href: "/services", label: "Services", icon: LayoutGrid },
    ],
  },
  {
    title: "Config",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

const RAIL_WIDTH = 56;
const EXPAND_DELAY_MS = 150;
const COLLAPSE_DELAY_MS = 300;

export function Sidebar() {
  const { pinned } = useSidebar();
  const [hovered, setHovered] = useState(false);
  const expandTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const expanded = pinned || hovered;

  const handleEnter = () => {
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
    if (pinned) return;
    expandTimer.current = setTimeout(() => setHovered(true), EXPAND_DELAY_MS);
  };

  const handleLeave = () => {
    if (expandTimer.current) clearTimeout(expandTimer.current);
    if (pinned) return;
    collapseTimer.current = setTimeout(() => setHovered(false), COLLAPSE_DELAY_MS);
  };

  return (
    <>
      {/* Rail reservation — always 56px on lg+, even when expanded (overlay on top) */}
      <div
        aria-hidden
        className="hidden lg:block"
        style={{ width: pinned ? 240 : RAIL_WIDTH }}
      />
      <aside
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        className={cn(
          "fixed left-0 top-0 z-40 hidden h-full flex-col border-r border-border bg-sidebar transition-[width] duration-200 ease-out lg:flex",
        )}
        style={{ width: expanded ? 240 : RAIL_WIDTH }}
      >
        <SidebarContent expanded={expanded} />
      </aside>
    </>
  );
}

export function SidebarContent({ expanded = true }: { expanded?: boolean }) {
  const { pinned, togglePinned } = useSidebar();

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 items-center border-b border-border/60",
          expanded ? "justify-between px-3" : "justify-center px-0",
        )}
      >
        <Link
          href="/command-center"
          className={cn(
            "flex items-center gap-2 overflow-hidden transition-opacity",
            expanded ? "opacity-100" : "w-0 opacity-0 pointer-events-none",
          )}
          aria-label="ShieldWithLocus"
        >
          <ShieldMark size={18} className="text-primary shrink-0" />
          <span className="type-wordmark text-foreground whitespace-nowrap">ShieldWith</span>
          <LocusWordmark className="text-foreground" height={14} />
        </Link>
        {!expanded && (
          <Link
            href="/command-center"
            aria-label="ShieldWithLocus"
            className="flex items-center justify-center"
          >
            <ShieldMark size={20} className="text-primary" />
          </Link>
        )}
        {expanded && (
          <button
            type="button"
            onClick={togglePinned}
            aria-label={pinned ? "Unpin sidebar" : "Pin sidebar"}
            title={pinned ? "Unpin sidebar" : "Pin sidebar open"}
            className="shrink-0 p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            {pinned ? (
              <PinOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Pin className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2">
        {navSections.map((section, i) => (
          <SidebarSection
            key={section.title}
            section={section}
            expanded={expanded}
            isFirst={i === 0}
          />
        ))}
      </nav>

      <SidebarFooter expanded={expanded} />
    </div>
  );
}

function SidebarSection({
  section,
  expanded,
  isFirst,
}: {
  section: NavSection;
  expanded: boolean;
  isFirst: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className={cn("mb-3", isFirst && "mt-0")}>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.h3
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="type-caption mb-1.5 px-3 text-muted-foreground"
          >
            {section.title}
          </motion.h3>
        )}
      </AnimatePresence>
      <ul className="flex flex-col gap-0.5 px-2">
        {section.items.map((item) => {
          const isActive =
            pathname === item.href || pathname?.startsWith(item.href + "/");
          return (
            <li key={item.href} className="relative">
              {isActive && (
                <motion.span
                  layoutId="shield-sidebar-active"
                  className="absolute inset-0 bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
              <Link
                href={item.href}
                className={cn(
                  "relative flex h-9 items-center text-sm transition-colors",
                  expanded ? "gap-3 px-2" : "justify-center px-0",
                  isActive
                    ? "font-medium text-primary-foreground"
                    : "text-secondary-foreground hover:text-foreground",
                )}
                title={!expanded ? item.label : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.12 }}
                      className="truncate whitespace-nowrap"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarFooter({ expanded }: { expanded: boolean }) {
  const router = useRouter();
  const { data } = useSession();
  const email = data?.user?.email ?? "";

  if (!email) return null;

  const initials = email
    .split("@")[0]
    .split(/[._-]/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSignOut = async () => {
    try {
      await signOut({ redirect: false });
      toast.success("Signed out");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    }
  };

  return (
    <div className={cn("border-t border-border/60 py-2", expanded ? "px-2" : "px-0")}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Account menu"
              className={cn(
                "flex w-full items-center gap-2 text-left transition-colors",
                expanded ? "justify-start px-2" : "justify-center px-0",
                "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-border bg-card text-[11px] text-foreground">
                {initials || "U"}
              </span>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className="min-w-0 flex-1 whitespace-nowrap"
                  >
                    <span className="block truncate type-body-sm text-foreground">Account</span>
                    <span className="block truncate text-xs text-muted-foreground">{email}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          }
        />
        <DropdownMenuContent
          side="top"
          align={expanded ? "start" : "center"}
          sideOffset={8}
          className="w-60"
        >
          <div className="px-2 py-2">
            <div className="truncate type-body-sm font-medium text-foreground">Account</div>
            <div className="truncate text-xs text-muted-foreground">{email}</div>
          </div>
          <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
