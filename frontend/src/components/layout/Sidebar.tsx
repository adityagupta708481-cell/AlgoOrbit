"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Brain,
  ChevronDown,
  ChevronRight,
  Code2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageSquareCode,
  RotateCcw,
} from "lucide-react";

import { BrandLogo } from "@/components/layout/BrandLogo";
import { KulhadIcon } from "@/components/ui/kulhad-icon";
import { useAuthActions, useCurrentUser } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const PLATFORM_SUBLINKS = [
  { label: "Overview", href: "/coding-profiles" },
  { label: "LeetCode", href: "/coding-profiles/leetcode" },
  { label: "Codeforces", href: "/coding-profiles/codeforces" },
  { label: "CodeChef", href: "/coding-profiles/codechef" },
  { label: "HackerRank", href: "/coding-profiles/hackerrank" },
  { label: "GitHub", href: "/coding-profiles/github" },
] as const;

const TRACKING_LINKS = [
  { label: "CS & Aptitude", href: "/cs-fundamentals", icon: BookOpen },
  { label: "Daily Revision", href: "/revisions", icon: RotateCcw },
] as const;

const INTELLIGENCE_LINKS = [
  { label: "AI Score & Match", href: "/ai-analysis", icon: Brain },
  { label: "Mock Interview", href: "/mock-interview", icon: MessageSquareCode },
  { label: "Plans & Recharge", href: "/billing", icon: CreditCard },
] as const;

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const { data: user } = useCurrentUser();
  const { logoutMutation } = useAuthActions();
  const [profilesExpanded, setProfilesExpanded] = useState(true);

  const isProfilesActive = pathname.startsWith("/coding-profiles");

  const renderLink = (item: {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const active =
      item.href === "/dashboard"
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        className={cn(
          "group relative flex min-h-[38px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
          active
            ? "bg-[var(--primary-soft)] text-[var(--primary)]"
            : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]/80 hover:text-[var(--foreground)]",
        )}
      >
        {active ? (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--primary)]"
          />
        ) : null}
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <Link href="/dashboard" onClick={onNavigate} aria-label="Place-U Home">
          <BrandLogo size="sm" />
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {/* WORKSPACE */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]/80">
            Workspace
          </p>
          {renderLink({ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard })}
        </div>

        {/* TRACKING */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]/80">
            Tracking
          </p>

          <div>
            <button
              type="button"
              onClick={() => setProfilesExpanded((prev) => !prev)}
              className={cn(
                "flex min-h-[38px] w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                isProfilesActive
                  ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]/80 hover:text-[var(--foreground)]",
              )}
            >
              <span className="flex items-center gap-2.5">
                <Code2 className="h-4 w-4 shrink-0" />
                <span>Coding Profiles</span>
              </span>
              {profilesExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>

            {profilesExpanded ? (
              <div className="mt-1 ml-4 space-y-0.5 border-l border-[var(--border)] pl-3">
                {PLATFORM_SUBLINKS.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "block rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-[var(--muted)] text-[var(--foreground)]"
                          : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]/70 hover:text-[var(--foreground)]",
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {TRACKING_LINKS.map((item) => renderLink(item))}
        </div>

        {/* INTELLIGENCE */}
        <div className="space-y-1">
          <p className="px-2.5 pb-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]/80">
            Intelligence
          </p>
          {INTELLIGENCE_LINKS.map((item) => renderLink(item))}
        </div>
      </nav>

      <div className="space-y-2 border-t border-[var(--border)] p-3">
        <Link
          href="/billing"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs transition-colors hover:border-[var(--primary)]/50"
        >
          <span className="flex items-center gap-2 font-medium">
            <KulhadIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>{user?.is_premium_active ? "Pro Pass Active" : "Upgrade / Recharge"}</span>
          </span>
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              user?.is_premium_active ? "bg-[var(--success)]" : "bg-[var(--primary)]",
            )}
          />
        </Link>

        {user ? (
          <div className="truncate px-1.5 pt-0.5">
            <p className="truncate text-xs font-medium text-[var(--foreground)]">
              {user.full_name}
            </p>
            <p className="truncate text-[11px] text-[var(--muted-foreground)]">{user.email}</p>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => logoutMutation.mutate()}
          className="flex min-h-[36px] w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--danger)]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
