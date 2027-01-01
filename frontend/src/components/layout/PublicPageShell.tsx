import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";

const FOOTER_LINKS = [
  { href: "/pricing", label: "Pricing & Plans" },
  { href: "/contact", label: "Contact Us" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/refunds", label: "Refunds & Cancellations" },
] as const;

interface PublicPageShellProps {
  title: string;
  subtitle: string;
  badge?: string;
  children: ReactNode;
}

export function PublicPageShell({ title, subtitle, badge, children }: PublicPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--canvas)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
          <Link href="/" aria-label="Place-U Home" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          <nav aria-label="Public links" className="hidden items-center gap-5 text-xs font-medium text-[var(--muted-foreground)] md:flex">
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-[var(--foreground)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12 sm:py-16">
        <div className="mb-10 space-y-3 border-b border-[var(--border)] pb-8">
          {badge ? (
            <p className="font-mono-num inline-block rounded-full border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
              {badge}
            </p>
          ) : null}
          <h1 className="text-h1 font-display font-bold">{title}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            {subtitle}
          </p>
        </div>

        {children}
      </main>

      <footer className="border-t border-[var(--border)] py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[var(--muted-foreground)]">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span>· Operated by Aditya (Legal Name: Aditya)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-[var(--foreground)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
