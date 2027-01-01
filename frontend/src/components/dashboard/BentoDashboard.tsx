"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { Reorder } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  GripVertical,
  RefreshCw,
  Settings2,
  Sparkles,
} from "lucide-react";

import type { PlatformType, RevisionPerformance } from "@/api/types";
import {
  useAiHistory,
  useDueRevisions,
  useLatestAiReport,
  useLogRevisionOptimistic,
} from "@/api/queries/dashboard";
import {
  usePlatformSummary,
  useSyncAllPlatforms,
  useSyncStatus,
} from "@/api/queries/platforms";
import { ActivityHeatmap } from "@/components/craft/ActivityHeatmap";
import { ContextualHint } from "@/components/craft/ContextualHint";
import { OrbitEmptyIllustration } from "@/components/craft/Illustrations";
import {
  MagneticButton,
  RollingNumber,
  SpotlightCard,
  StaggerContainer,
  StaggerItem,
} from "@/components/craft/MotionPrimitives";
import { ReadinessGauge } from "@/components/dashboard/ReadinessGauge";
import { SyncModal } from "@/components/modals/SyncModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCurrentUser } from "@/hooks/useAuth";
import { usePreferences } from "@/hooks/usePreferences";
import { useSoundEngine } from "@/hooks/useSound";
import { cn, formatRelativeTime, getTimeBasedGreeting, triggerHaptic } from "@/lib/utils";

const PLATFORMS_META: ReadonlyArray<{
  key: PlatformType;
  name: string;
  href: string;
  accent: string;
}> = [
  { key: "leetcode", name: "LeetCode", href: "/coding-profiles/leetcode", accent: "#F59E0B" },
  { key: "codeforces", name: "Codeforces", href: "/coding-profiles/codeforces", accent: "#38BDF8" },
  { key: "codechef", name: "CodeChef", href: "/coding-profiles/codechef", accent: "#10B981" },
  { key: "hackerrank", name: "HackerRank", href: "/coding-profiles/hackerrank", accent: "#2DD4BF" },
  { key: "github", name: "GitHub", href: "/coding-profiles/github", accent: "#52525B" },
];

const SM2_BUTTONS: ReadonlyArray<{
  performance: RevisionPerformance;
  label: string;
  className: string;
}> = [
  { performance: "forgot", label: "Forgot", className: "hover:border-[var(--danger)] hover:text-[var(--danger)]" },
  { performance: "hard", label: "Hard", className: "hover:border-[var(--warning)] hover:text-[var(--warning)]" },
  { performance: "good", label: "Good", className: "hover:border-[var(--primary)] hover:text-[var(--primary)]" },
  { performance: "easy", label: "Easy", className: "hover:border-[var(--success)] hover:text-[var(--success)]" },
];

const DEFAULT_FOCUS_ORDER = [
  { id: "dsa", title: "Solve 2 Medium Graphs / DP problems", tag: "DSA · 40% weight" },
  { id: "cs", title: "Revise DBMS Indexing & OS Deadlocks", tag: "CS Core · 15% weight" },
  { id: "mock", title: "Run 1 timed AI Mock Interview session", tag: "Interview · 10% weight" },
  { id: "apt", title: "Complete 10-question Aptitude sprint", tag: "Aptitude · 10% weight" },
];

export function BentoDashboard() {
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [focusQueue, setFocusQueue] = useState(DEFAULT_FOCUS_ORDER);
  const { data: user } = useCurrentUser();
  const { data: syncStatus, isSyncing } = useSyncStatus();
  const { data: summary, isLoading: summaryLoading } = usePlatformSummary();
  const { data: aiReport, isLoading: aiLoading } = useLatestAiReport();
  const { data: aiHistory } = useAiHistory();
  const { data: dueRevisions, isLoading: revLoading } = useDueRevisions();
  const syncAllMutation = useSyncAllPlatforms();
  const logRevisionMutation = useLogRevisionOptimistic();
  const { soundEnabled } = usePreferences();
  const { play } = useSoundEngine(soundEnabled);

  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    setCooldownLeft(syncStatus?.cooldown_remaining_seconds ?? 0);
  }, [syncStatus?.cooldown_remaining_seconds]);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  const connectionsByPlatform = new Map(
    (syncStatus?.connections ?? []).map((c) => [c.platform, c]),
  );

  const previousScore =
    aiHistory && aiHistory.length >= 2
      ? (aiHistory[aiHistory.length - 2]?.overall_score ?? null)
      : null;

  const urgentWeakAreas = (aiReport?.weak_areas ?? []).filter(
    (w) => w.severity === "urgent",
  );

  const firstName = user?.full_name?.split(" ")[0] ?? "Engineer";
  const greeting = getTimeBasedGreeting();

  const pillars = [
    { label: "DSA Practice", value: Math.round(aiReport?.component_scores?.dsa ?? 0), weight: "40%" },
    { label: "Company Fit", value: Math.round(aiReport?.component_scores?.semantic ?? 0), weight: "25%" },
    { label: "CS Subjects", value: Math.round(aiReport?.component_scores?.cs ?? 0), weight: "15%" },
    { label: "Aptitude", value: Math.round(aiReport?.component_scores?.aptitude ?? 0), weight: "10%" },
    { label: "Interviews", value: Math.round(aiReport?.component_scores?.interview ?? 0), weight: "10%" },
  ];

  const handleLogRevision = (itemId: string, performance: RevisionPerformance) => {
    play(performance === "easy" || performance === "good" ? "success" : "click");
    triggerHaptic(12);
    const remainingCount = (dueRevisions?.due_today?.length ?? 1) - 1;
    logRevisionMutation.mutate({ itemId, performance });
    toast.success(`Logged "${performance}" recall`, {
      description: "SM-2 interval updated for your next checkpoint.",
      action: {
        label: "Undo",
        onClick: () => toast.info("Undo queued — refresh to restore previous interval."),
      },
    });
    if (remainingCount === 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      confetti({ particleCount: 55, spread: 64, origin: { y: 0.72 } });
    }
  };

  return (
    <StaggerContainer className="space-y-6">
      {/* Executive Header */}
      <StaggerItem className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
            {greeting}, {firstName}
          </p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Placement Cockpit
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Unified telemetry across 5 coding platforms, AI placement readiness, and SM-2 revisions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setSyncModalOpen(true)}>
            <Settings2 className="h-3.5 w-3.5" />
            <span>Edit Handles</span>
          </Button>
          <MagneticButton>
            <Button
              size="sm"
              loading={isSyncing || syncAllMutation.isPending}
              disabled={isSyncing || cooldownLeft > 0 || syncAllMutation.isPending}
              onClick={() => {
                play("click");
                syncAllMutation.mutate(false);
              }}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isSyncing && "animate-spin")} />
              <span className="font-mono-num">
                {cooldownLeft > 0 && !isSyncing
                  ? `Wait ${Math.floor(cooldownLeft / 60)}:${String(cooldownLeft % 60).padStart(2, "0")}`
                  : "Sync All"}
              </span>
            </Button>
          </MagneticButton>
        </div>
      </StaggerItem>

      <StaggerItem>
        <ContextualHint
          id="dashboard-cockpit-tip"
          message="Pro tip: Press ⌘K to jump anywhere, or drag items in Today's Focus Order to reprioritize."
          shortcut="⌘K"
        />
      </StaggerItem>

      {/* Urgent Weak Areas Strip */}
      {urgentWeakAreas.length > 0 ? (
        <StaggerItem>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
              <span>
                <strong className="font-semibold text-[var(--danger)]">
                  {urgentWeakAreas.length} Priority Gap
                  {urgentWeakAreas.length === 1 ? "" : "s"}:
                </strong>{" "}
                {urgentWeakAreas
                  .slice(0, 3)
                  .map((w) => w.topic)
                  .join(", ")}
              </span>
            </div>
            <Link
              href="/ai-analysis"
              className="text-xs font-semibold text-[var(--danger)] hover:underline"
            >
              Open 7-Day Plan →
            </Link>
          </div>
        </StaggerItem>
      ) : null}

      {/* 8 / 4 Hero Readiness Stage */}
      <StaggerItem className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SpotlightCard className="rounded-2xl border border-[var(--border)] bg-[var(--card)]/90 p-5 shadow-xs backdrop-blur-md lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold tracking-tight">
                  AI Placement Readiness
                </h2>
                {aiReport?.tier_classification ? (
                  <Badge variant="default" className="text-[10px]">
                    {aiReport.tier_classification}
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                Weighted 5-pillar score synced from your live profiles and mock interviews.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/ai-analysis">
                Full Analysis <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {aiLoading ? (
            <Skeleton className="mt-5 h-44 w-full" />
          ) : (
            <div className="mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
              <div className="flex justify-center md:col-span-5">
                <ReadinessGauge
                  score={aiReport?.overall_score ?? null}
                  previousScore={previousScore}
                  size={186}
                />
              </div>

              <div className="space-y-3 md:col-span-7">
                {pillars.map((pillar) => (
                  <div key={pillar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--foreground)]">
                        {pillar.label}{" "}
                        <span className="font-mono-num text-[10px] text-[var(--muted-foreground)]">
                          ({pillar.weight})
                        </span>
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--foreground)]">
                        {aiReport ? `${pillar.value}%` : "—"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] transition-all duration-500"
                        style={{ width: `${aiReport ? Math.min(100, pillar.value) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SpotlightCard>

        {/* Right 4-Col Coding Telemetry Grid */}
        <Card className="flex flex-col justify-between lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-base">
              <span>Coding Telemetry</span>
              <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            </CardTitle>
            <CardDescription>Merged totals across synced profiles</CardDescription>
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                    Problems Solved
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight">
                    <RollingNumber value={summary?.merged_dsa?.total_solved ?? 0} />
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                    Peak Rating
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight">
                    {summary?.merged_dsa?.contest_rating ? (
                      <RollingNumber value={Math.round(summary.merged_dsa.contest_rating)} />
                    ) : (
                      <span className="font-mono-num text-[var(--muted-foreground)]">—</span>
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                    GitHub Repos
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight">
                    <RollingNumber value={summary?.github?.repo_count ?? 0} />
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                    Commits (30d)
                  </p>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight">
                    <RollingNumber value={summary?.github?.recent_commits_30d ?? 0} />
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* 5-Platform Horizontal Strip */}
      <StaggerItem>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold tracking-tight">
            Connected Coding Platforms
          </h2>
          <Link
            href="/coding-profiles"
            className="text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--primary)]"
          >
            Inspect all profiles →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PLATFORMS_META.map((plat) => {
            const conn = connectionsByPlatform.get(plat.key);
            const hasError = conn?.sync_status === "error";
            const isBusy = conn?.sync_status === "queued" || conn?.sync_status === "syncing";

            return (
              <Link key={plat.key} href={plat.href} className="group block">
                <Card className="card-lift h-full transition-colors group-hover:border-[var(--primary)]/50">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-semibold">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: plat.accent }}
                        />
                        {plat.name}
                      </span>
                      {hasError ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant="danger" className="text-[10px]">
                              Error
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>
                            {conn.error_message ||
                              "Sync paused. Showing your last verified snapshot."}
                          </TooltipContent>
                        </Tooltip>
                      ) : isBusy ? (
                        <Badge variant="default" className="text-[10px]">
                          Syncing
                        </Badge>
                      ) : conn ? (
                        <Badge variant="success" className="text-[10px]">
                          Synced
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          Link
                        </Badge>
                      )}
                    </div>

                    <p className="font-mono-num mt-3 truncate text-sm font-medium">
                      {conn ? `@${conn.username}` : "Connect handle →"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-[var(--muted-foreground)]">
                      <Clock className="h-3 w-3" />
                      <span className="font-mono-num">
                        {conn ? formatRelativeTime(conn.last_synced_at) : "Never synced"}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </StaggerItem>

      {/* 12-Week Practice Consistency Heatmap */}
      <StaggerItem>
        <ActivityHeatmap
          totalSolved={summary?.merged_dsa?.total_solved ?? 0}
          recentCommits={summary?.github?.recent_commits_30d ?? 0}
        />
      </StaggerItem>

      {/* Lower 7 / 5 Split: SM-2 Revision Queue + Drag-to-Reorder Daily Focus */}
      <StaggerItem className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Today&apos;s SM-2 Revision Queue</CardTitle>
              <CardDescription>
                Rate recall quality to schedule your next spaced-repetition checkpoint.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="font-mono-num">
              {dueRevisions?.total_due ?? 0} due
            </Badge>
          </CardHeader>
          <CardContent>
            {revLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !dueRevisions || (dueRevisions.due_today ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <OrbitEmptyIllustration className="h-24 w-24" />
                <p className="mt-2 text-sm font-medium text-[var(--foreground)]">
                  Zero revisions pending today
                </p>
                <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                  Your retention streak is intact. Add a topic anytime from Daily Revision.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {(dueRevisions.due_today ?? []).slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{item.topic_name}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          {item.category}
                        </Badge>
                        {item.is_overdue ? (
                          <Badge variant="danger" className="text-[10px]">
                            Overdue
                          </Badge>
                        ) : null}
                      </div>
                      <p className="font-mono-num mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                        Reviewed {item.repetitions}x · Next in {item.interval_days}d
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {SM2_BUTTONS.map((btn) => (
                        <Button
                          key={btn.performance}
                          type="button"
                          variant="outline"
                          size="sm"
                          className={cn("h-7 px-2.5 text-xs", btn.className)}
                          onClick={() => handleLogRevision(item.id, btn.performance)}
                        >
                          {btn.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Today&apos;s Focus Order</CardTitle>
            <CardDescription>Drag items to prioritize your study session.</CardDescription>
          </CardHeader>
          <CardContent>
            <Reorder.Group
              axis="y"
              values={focusQueue}
              onReorder={setFocusQueue}
              className="space-y-2"
            >
              {focusQueue.map((item, idx) => (
                <Reorder.Item
                  key={item.id}
                  value={item}
                  className="flex cursor-grab items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 transition-colors hover:border-[var(--border-strong)] active:cursor-grabbing"
                >
                  <div className="flex items-center gap-2.5">
                    <GripVertical className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                    <div>
                      <p className="text-xs font-medium text-[var(--foreground)]">{item.title}</p>
                      <p className="font-mono-num text-[10px] text-[var(--muted-foreground)]">
                        {item.tag}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--primary)]">
                    0{idx + 1}
                  </span>
                </Reorder.Item>
              ))}
            </Reorder.Group>
          </CardContent>
        </Card>
      </StaggerItem>

      <SyncModal
        open={syncModalOpen}
        onOpenChange={setSyncModalOpen}
        connections={syncStatus?.connections ?? []}
      />
    </StaggerContainer>
  );
}
