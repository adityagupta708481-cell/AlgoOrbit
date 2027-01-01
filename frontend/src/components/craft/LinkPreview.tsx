"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { SPRING_SNAPPY } from "@/components/craft/MotionPrimitives";
import { cn } from "@/lib/utils";

interface LinkPreviewProps {
  children: ReactNode;
  title: string;
  description: string;
  meta?: string;
  accent?: string;
  className?: string;
}

/**
 * Floating Link Hover Preview Card (#59).
 * Appears smoothly above the trigger on hover/focus with spring physics.
 */
export function LinkPreview({
  children,
  title,
  description,
  meta,
  accent = "var(--primary)",
  className,
}: LinkPreviewProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className={cn("relative inline-block", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open ? (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={SPRING_SNAPPY}
            className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2.5 block w-64 -translate-x-1/2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]/95 p-3 text-left shadow-xl backdrop-blur-xl"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: accent }}
                />
                {title}
              </span>
              {meta ? (
                <span className="font-mono-num text-[10px] font-semibold text-[var(--primary)]">
                  {meta}
                </span>
              ) : null}
            </span>
            <span className="mt-1 block text-[11px] leading-relaxed text-[var(--muted-foreground)]">
              {description}
            </span>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
