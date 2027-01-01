"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Command, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { usePreferences } from "@/hooks/usePreferences";

const TOUR_STEPS = [
  {
    badge: "Step 1 of 4",
    title: "Your Unified Placement Score",
    body: "Place-U combines your 5 coding profiles, 32 CS subjects, aptitude accuracy, and mock interviews into one live 0–100 score.",
  },
  {
    badge: "Step 2 of 4",
    title: "Instant Command Palette (⌘K)",
    body: "Press ⌘K (or Ctrl+K) anywhere to jump between platforms, toggle compact density, enable soft UI sounds, or trigger a full platform sync.",
  },
  {
    badge: "Step 3 of 4",
    title: "Daily SM-2 Spaced Repetition",
    body: "Rate due topics using keyboard keys 1–4 (Forgot, Hard, Good, Easy). Place-U automatically schedules your next review right before you forget.",
  },
  {
    badge: "Step 4 of 4",
    title: "Keyboard-First Navigation",
    body: "Press ? anytime to view shortcuts like G+D (Dashboard), G+C (Coding Profiles), G+R (Revisions), and G+A (AI Score).",
  },
] as const;

export function OnboardingTour() {
  const { tourOpen, completeTour, playSound } = usePreferences();
  const [stepIndex, setStepIndex] = useState(0);

  if (!tourOpen) return null;

  const current = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Place-U Workspace Tour"
          initial={{ y: 24, scale: 0.96, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 16, scale: 0.96, opacity: 0 }}
          className="glass-surface relative w-full max-w-md rounded-[var(--radius-outer)] border border-[var(--border-strong)] p-6"
        >
          <button
            type="button"
            aria-label="Close onboarding tour"
            onClick={completeTour}
            className="absolute top-4 right-4 rounded-lg p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
            {stepIndex === 1 ? <Command className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
            <span className="font-mono-num">{current.badge}</span>
          </div>

          <h2 className="font-display mt-3 text-lg font-semibold text-[var(--foreground)]">
            {current.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
            {current.body}
          </p>

          <div className="mt-6 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.badge}
                  type="button"
                  aria-label={`Go to tour step ${idx + 1}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIndex
                      ? "w-6 bg-[var(--primary)]"
                      : "w-1.5 bg-[var(--border-strong)]"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={completeTour}>
                Skip
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  playSound(isLast ? "success" : "click");
                  if (isLast) {
                    setStepIndex(0);
                    completeTour();
                  } else {
                    setStepIndex((prev) => prev + 1);
                  }
                }}
              >
                {isLast ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Start Exploring</span>
                  </>
                ) : (
                  <>
                    <span>Next Tip</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
