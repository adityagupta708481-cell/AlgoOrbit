"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, CheckCircle2, Plus } from "lucide-react";

import type { RevisionPerformance } from "@/api/types";
import { useCreateRevision } from "@/api/queries/academics";
import { useDueRevisions, useLogRevisionOptimistic } from "@/api/queries/dashboard";
import { OrbitEmptyIllustration } from "@/components/craft/Illustrations";
import {
  RollingNumber,
  SPRING_SNAPPY,
  SpotlightCard,
} from "@/components/craft/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDynamicTitle } from "@/hooks/useDynamicTitle";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti, triggerHaptic } from "@/lib/utils";

const RATINGS: ReadonlyArray<{
  key: string;
  performance: RevisionPerformance;
  label: string;
  accent: string;
}> = [
  {
    key: "1",
    performance: "forgot",
    label: "Forgot",
    accent: "hover:border-[var(--danger)] hover:text-[var(--danger)]",
  },
  {
    key: "2",
    performance: "hard",
    label: "Hard",
    accent: "hover:border-[var(--warning)] hover:text-[var(--warning)]",
  },
  {
    key: "3",
    performance: "good",
    label: "Good",
    accent: "hover:border-[var(--primary)] hover:text-[var(--primary)]",
  },
  {
    key: "4",
    performance: "easy",
    label: "Easy",
    accent: "hover:border-[var(--success)] hover:text-[var(--success)]",
  },
];

export default function RevisionsPage() {
  const { data: dueData, isLoading } = useDueRevisions();
  const logMutation = useLogRevisionOptimistic();
  const createMutation = useCreateRevision();
  const { playSound } = usePreferences();

  const [addOpen, setAddOpen] = useState(false);
  const [topicName, setTopicName] = useState("");
  const [category, setCategory] = useState("DSA");

  const dueList = dueData?.due_today ?? [];
  const activeItem = dueList[0] ?? null;
  const totalDue = dueData?.total_due ?? 0;

  useDynamicTitle(
    totalDue > 0 ? `(${totalDue} due) Daily Revisions — Place-U` : "Daily Revisions — Place-U",
  );

  const handleRate = useCallback(
    (itemId: string, performance: RevisionPerformance) => {
      playSound("pop");
      triggerHaptic(12);
      const remainingAfter = dueList.length - 1;
      logMutation.mutate(
        { itemId, performance },
        {
          onSuccess: () => {
            if (remainingAfter <= 0) {
              playSound("celebrate");
              void fireConfetti("celebration");
            }
          },
        },
      );
    },
    [dueList.length, logMutation, playSound],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!activeItem || addOpen) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const matched = RATINGS.find((r) => r.key === event.key);
      if (matched) {
        event.preventDefault();
        handleRate(activeItem.id, matched.performance);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem, addOpen, handleRate]);

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (topicName.trim().length < 2 || category.trim().length < 2) return;
    await createMutation.mutateAsync({
      topic_name: topicName.trim(),
      category: category.trim(),
    });
    playSound("success");
    setTopicName("");
    setAddOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h1 font-display font-bold">Daily SM-2 Revisions</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Press keys{" "}
            <kbd className="font-mono-num rounded border border-[var(--border-strong)] bg-[var(--card)] px-1.5 py-0.5 text-[11px] font-semibold">
              1
            </kbd>
            –
            <kbd className="font-mono-num rounded border border-[var(--border-strong)] bg-[var(--card)] px-1.5 py-0.5 text-[11px] font-semibold">
              4
            </kbd>{" "}
            to rate the top topic card without touching the mouse.
          </p>
        </div>

        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          <span>Add Revision Topic</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Due Today</p>
          <p className="mt-1 text-2xl font-bold">
            <RollingNumber value={totalDue} />
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-[var(--danger)]">
            <RollingNumber value={dueData?.overdue_count ?? 0} />
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Upcoming Queue</p>
          <p className="mt-1 text-2xl font-bold text-[var(--success)]">
            <RollingNumber value={(dueData?.upcoming_7d ?? []).reduce((sum, d) => sum + d.count, 0)} />
          </p>
        </SpotlightCard>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Review Queue</CardTitle>
          <CardDescription>
            SuperMemo SM-2 schedules each topic right before your forgetting curve drops.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : dueList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <OrbitEmptyIllustration className="h-28 w-28" />
              <p className="mt-3 flex items-center gap-1.5 text-base font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Zero revisions due today!</span>
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                You&apos;ve cleared today&apos;s queue. Add a custom topic anytime to enroll it.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {dueList.map((item, index) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 32, scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-inner)] border p-4 ${
                      index === 0
                        ? "border-[var(--primary)]/45 bg-[var(--primary-soft)]/35 shadow-sm"
                        : "border-[var(--border)] bg-[var(--surface)]/70"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {index === 0 ? (
                          <Badge variant="default" className="font-mono-num text-[10px]">
                            ACTIVE CARD
                          </Badge>
                        ) : null}
                        <span className="font-display text-sm font-semibold">
                          {item.topic_name}
                        </span>
                        <Badge variant="secondary" className="text-[10px]">
                          {item.category}
                        </Badge>
                        {item.is_overdue ? (
                          <Badge variant="danger" className="text-[10px]">
                            Overdue
                          </Badge>
                        ) : null}
                      </div>
                      <p className="font-mono-num flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                        <CalendarDays className="h-3 w-3" />
                        <span>
                          Interval: {item.interval_days}d · Rep #{item.repetitions} · EF{" "}
                          {(item.ease_factor ?? 2.5).toFixed(2)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {RATINGS.map((r) => (
                        <button
                          key={r.performance}
                          type="button"
                          onClick={() => handleRate(item.id, r.performance)}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-inner)] border border-[var(--border-strong)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${r.accent}`}
                        >
                          <kbd className="font-mono-num text-[10px] opacity-65">{r.key}</kbd>
                          <span>{r.label}</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Topic to SM-2 Queue</DialogTitle>
            <DialogDescription>
              Enroll any DSA pattern, CS concept, or system design note into daily spaced
              repetition.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleAddCustom(e)} className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="rev-topic" className="text-xs font-medium">
                Topic Name
              </label>
              <Input
                id="rev-topic"
                placeholder="e.g. Dijkstra with Priority Queue"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="rev-cat" className="text-xs font-medium">
                Category
              </label>
              <Input
                id="rev-cat"
                placeholder="e.g. DSA, DBMS, OS, CN, OOP"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Enroll Topic
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
