"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";

import { SPRING_SNAPPY } from "@/components/craft/MotionPrimitives";
import { cn } from "@/lib/utils";

const PLATFORM_TABS = [
  { href: "/coding-profiles", label: "Overview" },
  { href: "/coding-profiles/leetcode", label: "LeetCode" },
  { href: "/coding-profiles/codeforces", label: "Codeforces" },
  { href: "/coding-profiles/codechef", label: "CodeChef" },
  { href: "/coding-profiles/hackerrank", label: "HackerRank" },
  { href: "/coding-profiles/github", label: "GitHub" },
] as const;

export function CodingProfilesNav() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]/75 p-1.5 backdrop-blur-md">
      {PLATFORM_TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            onMouseEnter={() => router.prefetch(tab.href)}
            className={cn(
              "relative rounded-[var(--radius-inner)] px-3.5 py-2 text-xs font-medium transition-colors",
              active
                ? "text-[var(--foreground)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
            )}
          >
            {active ? (
              <motion.span
                layoutId="coding-profiles-tab-pill"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-[var(--radius-inner)] border border-[var(--primary)]/30 bg-[var(--card)] shadow-xs"
              />
            ) : null}
            <span className="relative z-10">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
