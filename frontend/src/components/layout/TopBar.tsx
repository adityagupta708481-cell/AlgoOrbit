"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import {
  ChevronRight,
  Command,
  HelpCircle,
  Keyboard,
  Menu,
  MousePointerClick,
  Sparkles,
  Rows3,
  Rows4,
  Volume2,
  VolumeX,
} from "lucide-react";

import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePreferences } from "@/hooks/usePreferences";

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  "coding-profiles": "Coding Profiles",
  leetcode: "LeetCode",
  codeforces: "Codeforces",
  codechef: "CodeChef",
  hackerrank: "HackerRank",
  github: "GitHub",
  "cs-fundamentals": "CS & Aptitude",
  revisions: "Daily Revisions",
  "ai-analysis": "AI Score & Match",
  "mock-interview": "Mock Interview",
  billing: "Passes & Billing",
};

export function TopBar({
  onOpenCommand,
  onOpenMobileMenu,
  onOpenShortcuts,
}: {
  onOpenCommand: () => void;
  onOpenMobileMenu: () => void;
  onOpenShortcuts: () => void;
}) {
  const pathname = usePathname();
  const { density, toggleDensity, soundEnabled, toggleSound, customCursorEnabled, toggleCustomCursor, resetTour, hyperOrbit } = usePreferences();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);

  // Hide-and-return smart header on scroll
  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > 96 && latest > previous + 6) {
      setHidden(true);
    } else if (latest < previous - 4 || latest <= 64) {
      setHidden(false);
    }
  });

  useEffect(() => {
    setHidden(false);
  }, [pathname]);

  const segments = pathname.split("/").filter(Boolean);

  return (
    <motion.header
      animate={{ y: hidden ? "-100%" : "0%" }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--canvas)]/82 px-4 backdrop-blur-xl lg:px-6"
    >
      {/* Left: Mobile Menu Trigger + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation sheet"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-xs">
          {segments.map((seg, idx) => {
            const href = `/${segments.slice(0, idx + 1).join("/")}`;
            const label = ROUTE_LABELS[seg] ?? seg;
            const isLast = idx === segments.length - 1;
            return (
              <Fragment key={href}>
                {idx > 0 ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]/60" />
                ) : null}
                {isLast ? (
                  <span className="truncate font-semibold text-[var(--foreground)]">{label}</span>
                ) : (
                  <Link
                    href={href}
                    className="truncate text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
                  >
                    {label}
                  </Link>
                )}
              </Fragment>
            );
          })}
        </nav>
      </div>

      {/* Right: Command Palette Search + Density + Sound + Tour + Shortcuts + Theme */}
      <div className="flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-9 items-center gap-2 rounded-[var(--radius-inner)] border border-[var(--border-strong)] bg-[var(--surface)]/80 px-3 text-xs text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)]/50 hover:text-[var(--foreground)]"
          aria-label="Open command palette (Command K)"
        >
          <Command className="h-3.5 w-3.5 text-[var(--primary)]" />
          <span className="hidden sm:inline">Search or jump...</span>
          <kbd className="font-mono-num hidden rounded border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-semibold sm:inline">
            ⌘K
          </kbd>
        </button>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Switch to ${density === "comfortable" ? "compact" : "comfortable"} density`}
              onClick={toggleDensity}
              className="hidden sm:inline-flex"
            >
              {density === "compact" ? (
                <Rows4 className="h-4 w-4 text-[var(--primary)]" />
              ) : (
                <Rows3 className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Density: {density === "compact" ? "Compact" : "Comfortable"}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={soundEnabled ? "Mute soft UI sounds" : "Enable soft UI sounds"}
              onClick={toggleSound}
              className="hidden sm:inline-flex"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[var(--primary)]" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{soundEnabled ? "Soft UI sounds: ON" : "Soft UI sounds: OFF"}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Keyboard shortcuts"
              onClick={onOpenShortcuts}
              className="hidden md:inline-flex"
            >
              <Keyboard className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Shortcuts (?)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Replay workspace tour"
              onClick={resetTour}
              className="hidden md:inline-flex"
            >
              <HelpCircle className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Workspace tour</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={customCursorEnabled ? "Disable orbital cursor" : "Enable orbital cursor"}
              onClick={toggleCustomCursor}
              className="hidden md:inline-flex"
            >
              <MousePointerClick className={customCursorEnabled ? "h-4 w-4 text-[var(--primary)]" : "h-4 w-4"} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{customCursorEnabled ? "Orbital cursor: ON" : "Orbital cursor: OFF"}</TooltipContent>
        </Tooltip>

        {hyperOrbit ? (
          <span className="font-mono-num hidden items-center gap-1 rounded-full border border-[var(--primary)]/40 bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)] sm:inline-flex">
            <Sparkles className="h-3 w-3" />
            HYPER
          </span>
        ) : null}

        <ThemeToggle />
      </div>
    </motion.header>
  );
}
