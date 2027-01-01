"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const HIGHLIGHTS = [
  "Auto-sync LeetCode, Codeforces, CodeChef, HackerRank & GitHub",
  "Transparent 0–100 placement score matched against 15 top companies",
  "32 CS Core topics, aptitude tracker, and SM-2 daily revision free forever",
] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isOnboarding = pathname === "/onboarding";
  const backHref = isOnboarding ? "/dashboard" : "/";
  const backLabel = isOnboarding ? "Go to Dashboard" : "Back to Home";

  return (
    <div className="grid min-h-screen grid-cols-1 bg-transparent text-[var(--foreground)] lg:grid-cols-12">
      {/* Left Architectural Brand Panel (Desktop) */}
      <aside className="bg-grid-architectural relative hidden flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)]/84 p-10 backdrop-blur-xl lg:col-span-5 lg:flex xl:p-12">
        <Link href={backHref} prefetch={false}>
          <BrandLogo size="lg" subtitle="Placement Intelligence" />
        </Link>

        <div className="space-y-6">
          <div className="space-y-3">
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
              Built for Campus Placements
            </p>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight">
              One calm cockpit for{" "}
              <span className="font-editorial text-gradient-brand font-normal">
                all your coding prep.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              Stop switching between five tabs and messy spreadsheets. Keep every problem solved,
              CS note, and mock interview in one clear view.
            </p>
          </div>

          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-[var(--foreground)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              ["5", "Platforms"],
              ["15", "Companies"],
              ["32", "CS Topics"],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-3"
              >
                <p className="font-mono-num text-lg font-bold text-[var(--primary)]">{value}</p>
                <p className="text-[11px] text-[var(--muted-foreground)]">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-[var(--muted-foreground)]">
          Free forever for tracking · Optional AI recharge passes from ₹99
        </p>
      </aside>

      {/* Right Auth Workspace */}
      <div className="flex flex-col lg:col-span-7">
        <header className="flex items-center justify-between px-6 py-4">
          <Link
            href={backHref}
            prefetch={false}
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href={backHref} prefetch={false} className="lg:hidden">
              <BrandLogo size="sm" />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 pb-12 pt-4">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
