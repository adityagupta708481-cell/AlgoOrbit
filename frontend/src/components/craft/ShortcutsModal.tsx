"use client";

import { Keyboard } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUT_GROUPS = [
  {
    title: "Navigation (Press G then key)",
    items: [
      { keys: ["G", "D"], label: "Go to Dashboard" },
      { keys: ["G", "C"], label: "Go to Coding Profiles" },
      { keys: ["G", "S"], label: "Go to CS Subjects & Aptitude" },
      { keys: ["G", "R"], label: "Go to Daily Revisions" },
      { keys: ["G", "A"], label: "Go to AI Score & Company Match" },
      { keys: ["G", "M"], label: "Go to Mock Interview" },
      { keys: ["G", "B"], label: "Go to Billing & Passes" },
    ],
  },
  {
    title: "Power Actions",
    items: [
      { keys: ["⌘", "K"], label: "Open Command Palette" },
      { keys: ["?"], label: "Show Keyboard Shortcuts" },
      { keys: ["1", "–", "4"], label: "Rate top SM-2 revision card" },
    ],
  },
] as const;

export function ShortcutsModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[var(--primary)]" />
            <span>Keyboard Shortcuts</span>
          </DialogTitle>
          <DialogDescription>
            Navigate Place-U without lifting your hands off the keyboard.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <p className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                {group.title}
              </p>
              <div className="divide-y divide-[var(--border)] rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/60">
                {group.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-3.5 py-2 text-xs"
                  >
                    <span className="text-[var(--foreground)]">{item.label}</span>
                    <div className="flex items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="font-mono-num rounded border border-[var(--border-strong)] bg-[var(--card)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--foreground)] shadow-2xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
