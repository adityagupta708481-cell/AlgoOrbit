"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { PageTransition, ScrollProgressBar } from "@/components/craft/MotionPrimitives";
import { OnboardingTour } from "@/components/craft/OnboardingTour";
import { ShortcutsModal } from "@/components/craft/ShortcutsModal";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { usePreferences } from "@/hooks/usePreferences";

const ROUTE_TITLES: Record<string, { label: string; category: string }> = {
  "/dashboard": { label: "Placement Dashboard", category: "Workspace" },
  "/coding-profiles": { label: "Coding Profiles", category: "Coding" },
  "/coding-profiles/leetcode": { label: "LeetCode Stats", category: "Platform" },
  "/coding-profiles/codeforces": { label: "Codeforces Stats", category: "Platform" },
  "/coding-profiles/codechef": { label: "CodeChef Stats", category: "Platform" },
  "/coding-profiles/hackerrank": { label: "HackerRank Stats", category: "Platform" },
  "/coding-profiles/github": { label: "GitHub Stats", category: "Platform" },
  "/cs-fundamentals": { label: "CS Subjects & Aptitude", category: "Academics" },
  "/revisions": { label: "Daily SM-2 Revisions", category: "Memory" },
  "/ai-analysis": { label: "AI Score & Company Match", category: "AI Engine" },
  "/mock-interview": { label: "Mock Interview", category: "Practice" },
  "/billing": { label: "Passes & Billing", category: "Account" },
};

const CHORD_ROUTES: Record<string, string> = {
  d: "/dashboard",
  c: "/coding-profiles",
  s: "/cs-fundamentals",
  r: "/revisions",
  a: "/ai-analysis",
  m: "/mock-interview",
  b: "/billing",
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { recordRecentItem, tourCompleted, setTourOpen } = usePreferences();

  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const gChordActiveRef = useRef(false);
  const gChordTimerRef = useRef<number | null>(null);

  // Record recently viewed route
  useEffect(() => {
    const meta = ROUTE_TITLES[pathname];
    if (meta) {
      recordRecentItem({ href: pathname, label: meta.label, category: meta.category });
    }
  }, [pathname, recordRecentItem]);

  // Show first-time onboarding tour once on /dashboard
  useEffect(() => {
    if (pathname === "/dashboard" && !tourCompleted) {
      const id = window.setTimeout(() => setTourOpen(true), 900);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [pathname, tourCompleted, setTourOpen]);

  // Global keyboard shortcuts (⌘K, ?, G + key)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      const lower = event.key.toLowerCase();
      if (gChordActiveRef.current) {
        gChordActiveRef.current = false;
        if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
        const dest = CHORD_ROUTES[lower];
        if (dest) {
          event.preventDefault();
          router.push(dest);
        }
        return;
      }

      if (lower === "g") {
        gChordActiveRef.current = true;
        gChordTimerRef.current = window.setTimeout(() => {
          gChordActiveRef.current = false;
        }, 900);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
    };
  }, [router]);

  return (
    <div className="flex min-h-screen bg-transparent text-[var(--foreground)]">
      <ScrollProgressBar />

      {/* Desktop Fixed Sidebar */}
      <div className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        <Sidebar />
      </div>

      {/* Mobile Bottom Sheet Navigation Drawer */}
      <AnimatePresence>
        {mobileSheetOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileSheetOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation menu"
              initial={{ y: "100%" }}
              animate={{ y: "0%" }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 260 }}
              dragElastic={0.18}
              onDragEnd={(_e, info) => {
                if (info.offset.y > 90 || info.velocity.y > 400) {
                  setMobileSheetOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[84vh] w-full overflow-y-auto rounded-t-[1.5rem] border-t border-[var(--border-strong)] bg-[var(--surface)] pb-6 shadow-2xl"
            >
              <div className="sticky top-0 z-20 flex items-center justify-between bg-[var(--surface)] px-4 pt-3 pb-2">
                <div className="mx-auto h-1.5 w-11 rounded-full bg-[var(--border-strong)]" />
                <button
                  type="button"
                  aria-label="Close navigation sheet"
                  onClick={() => setMobileSheetOpen(false)}
                  className="absolute top-2.5 right-3 rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <Sidebar onNavigate={() => setMobileSheetOpen(false)} />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenCommand={() => setCommandOpen(true)}
          onOpenMobileMenu={() => setMobileSheetOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <PageTransition key={pathname}>{children}</PageTransition>
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsModal open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <OnboardingTour />
    </div>
  );
}
