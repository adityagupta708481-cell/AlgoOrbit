"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
  Clock,
  Code2,
  Compass,
  CreditCard,
  Keyboard,
  LayoutDashboard,
  MessageSquareCode,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  Rows3,
  Sparkles,
  SunMoon,
  Volume2,
} from "lucide-react";

import { useSyncAllPlatforms } from "@/api/queries/platforms";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { usePreferences } from "@/hooks/usePreferences";

const PLATFORM_LINKS = [
  { href: "/coding-profiles/leetcode", label: "LeetCode Profile & Tags" },
  { href: "/coding-profiles/codeforces", label: "Codeforces Rating & Contests" },
  { href: "/coding-profiles/codechef", label: "CodeChef Stars & Ranks" },
  { href: "/coding-profiles/hackerrank", label: "HackerRank Badges & Certs" },
  { href: "/coding-profiles/github", label: "GitHub Repos & Commits" },
] as const;

export function CommandPalette({
  open,
  onOpenChange,
  onOpenShortcuts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenShortcuts: () => void;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const syncMutation = useSyncAllPlatforms();
  const {
    recentItems,
    toggleDensity,
    density,
    toggleSound,
    soundEnabled,
    toggleCustomCursor,
    customCursorEnabled,
    resetTour,
    playSound,
  } = usePreferences();

  const runAndClose = (fn: () => void) => {
    playSound("click");
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Jump to a page, coding platform, or quick action..." />
      <CommandList>
        <CommandEmpty>No matching pages or actions found.</CommandEmpty>

        {recentItems.length > 0 ? (
          <>
            <CommandGroup heading="Recently Viewed">
              {recentItems.slice(0, 4).map((item) => (
                <CommandItem
                  key={item.href}
                  onSelect={() => runAndClose(() => router.push(item.href))}
                >
                  <Clock className="mr-2 h-4 w-4 text-[var(--muted-foreground)]" />
                  <span>{item.label}</span>
                  <CommandShortcut>{item.category}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        ) : null}

        <CommandGroup heading="Workspace Pages">
          <CommandItem onSelect={() => runAndClose(() => router.push("/dashboard"))}>
            <LayoutDashboard className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>Placement Dashboard</span>
            <CommandShortcut>G D</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/coding-profiles"))}>
            <Code2 className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>Coding Profiles Overview</span>
            <CommandShortcut>G C</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/cs-fundamentals"))}>
            <BookOpen className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>CS Subjects &amp; Aptitude</span>
            <CommandShortcut>G S</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/revisions"))}>
            <RotateCcw className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>Daily SM-2 Revisions</span>
            <CommandShortcut>G R</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/ai-analysis"))}>
            <Sparkles className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>AI Score &amp; Company Match</span>
            <CommandShortcut>G A</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/mock-interview"))}>
            <MessageSquareCode className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>Mock Interview Practice</span>
            <CommandShortcut>G M</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(() => router.push("/billing"))}>
            <CreditCard className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>AI Passes &amp; Billing</span>
            <CommandShortcut>G B</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Coding Platforms">
          {PLATFORM_LINKS.map((item) => (
            <CommandItem
              key={item.href}
              onSelect={() => runAndClose(() => router.push(item.href))}
            >
              <Code2 className="mr-2 h-4 w-4 text-[var(--muted-foreground)]" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Quick Actions & Preferences">
          <CommandItem onSelect={() => runAndClose(() => syncMutation.mutate(false))}>
            <RefreshCw className="mr-2 h-4 w-4 text-[var(--primary)]" />
            <span>Sync All 5 Coding Profiles Now</span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              runAndClose(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))
            }
          >
            <SunMoon className="mr-2 h-4 w-4" />
            <span>Switch to {resolvedTheme === "dark" ? "Light" : "Dark"} Theme</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(toggleDensity)}>
            <Rows3 className="mr-2 h-4 w-4" />
            <span>
              Switch to {density === "compact" ? "Comfortable" : "Compact"} Density
            </span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(toggleSound)}>
            <Volume2 className="mr-2 h-4 w-4" />
            <span>{soundEnabled ? "Mute" : "Enable"} Soft UI Sound Effects</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(toggleCustomCursor)}>
            <MousePointerClick className="mr-2 h-4 w-4" />
            <span>{customCursorEnabled ? "Disable" : "Enable"} Precision Orbital Cursor</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(resetTour)}>
            <Compass className="mr-2 h-4 w-4" />
            <span>Replay Interactive Onboarding Tour</span>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onOpenShortcuts)}>
            <Keyboard className="mr-2 h-4 w-4" />
            <span>View Keyboard Shortcuts</span>
            <CommandShortcut>?</CommandShortcut>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
