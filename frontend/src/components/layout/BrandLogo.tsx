"use client";

import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: "h-7 w-7",
  md: "h-8 w-8",
  lg: "h-9 w-9",
} as const;

/**
 * Bespoke Place-U geometric orbital vector mark.
 * Uses CSS custom properties so it adapts cleanly across Obsidian Dark & Porcelain Light.
 */
export function BrandLogo({
  size = "md",
  showWordmark = true,
  subtitle,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--card)] shadow-xs",
          SIZE_MAP[size],
        )}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pu-brand-ring" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--accent)" />
            </linearGradient>
          </defs>
          <ellipse
            cx="16"
            cy="16"
            rx="11.5"
            ry="5.2"
            transform="rotate(-28 16 16)"
            stroke="url(#pu-brand-ring)"
            strokeWidth="1.8"
          />
          <circle cx="16" cy="16" r="4.2" fill="var(--primary)" />
          <circle cx="24.5" cy="11.5" r="2.1" fill="var(--success)" />
        </svg>
      </span>
      {showWordmark ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-semibold tracking-tight text-[var(--foreground)]">
            Place-U
          </span>
          {subtitle ? (
            <span className="mt-0.5 text-[11px] font-normal text-[var(--muted-foreground)]">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
