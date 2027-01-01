"use client";

import { Lightbulb, X } from "lucide-react";

import { usePreferences } from "@/hooks/usePreferences";

interface ContextualHintProps {
  id: string;
  message: string;
  shortcut?: string;
}

/**
 * Dismissible Contextual Hint (#112) persisted in user preferences.
 */
export function ContextualHint({ id, message, shortcut }: ContextualHintProps) {
  const { dismissedHints, dismissHint } = usePreferences();

  if (dismissedHints.includes(id)) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary-soft)]/55 px-3.5 py-2 text-xs text-[var(--foreground)]">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
        <span>{message}</span>
        {shortcut ? (
          <kbd className="font-mono-num hidden rounded border border-[var(--border-strong)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-semibold sm:inline">
            {shortcut}
          </kbd>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => dismissHint(id)}
        aria-label="Dismiss tip"
        className="cursor-pointer rounded-md p-1 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
