"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckSquare, Search, Sparkles, Square } from "lucide-react";

import {
  useCompanyMatches,
  useRunAiEvaluation,
  useToggleActionPlanTask,
} from "@/api/queries/ai";
import { useBillingStatus } from "@/api/queries/billing";
import { useAiHistory, useLatestAiReport } from "@/api/queries/dashboard";
import { PremiumGateBanner } from "@/components/billing/PremiumGateBanner";
import { RatingTrendChart, type RatingTrendDatum } from "@/components/charts/PlatformCharts";
import { FileDropzone, RollingNumber } from "@/components/craft/MotionPrimitives";
import { ReadinessGauge } from "@/components/dashboard/ReadinessGauge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti, triggerHaptic } from "@/lib/utils";

function AiAnalysisInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { playSound } = usePreferences();

  const { data: billing } = useBillingStatus();
  const isPremium = billing?.is_premium_active ?? false;
  const { data: report, isLoading: reportLoading } = useLatestAiReport();
  const { data: history } = useAiHistory();
  const { data: matchData, isLoading: matchLoading } = useCompanyMatches(isPremium);
  const evaluateMutation = useRunAiEvaluation();
  const toggleTaskMutation = useToggleActionPlanTask();

  const [companySearch, setCompanySearch] = useState(searchParams.get("q") ?? "");
  const [selectedSlug, setSelectedSlug] = useState<string>(
    searchParams.get("company") ?? "google",
  );

  const updateUrlParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) {
      params.set(key, value.trim());
    } else {
      params.delete(key);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const filteredCompanies = useMemo(() => {
    const list = matchData?.matches ?? [];
    const q = companySearch.trim().toLowerCase();
    return list.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.tier.toLowerCase().includes(q),
    );
  }, [matchData?.matches, companySearch]);

  const selectedCompany =
    filteredCompanies.find((c) => c.slug === selectedSlug) ?? filteredCompanies[0] ?? null;

  const historyData: RatingTrendDatum[] = useMemo(
    () =>
      (history ?? []).map((pt, idx) => ({
        label:
          new Date(pt.created_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }) || `#${idx + 1}`,
        rating: Math.round(pt.overall_score),
      })),
    [history],
  );

  const tasks = report?.action_plan ?? [];
  const completedCount = tasks.filter((t) => t.completed).length;
  const planProgress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const inferenceLabel =
    report?.inference_mode === "hybrid_llm"
      ? "Smart AI"
      : report?.inference_mode === "local_onnx"
        ? "Local AI"
        : "Quick Score";

  const inferenceTooltip =
    report?.inference_mode === "hybrid_llm"
      ? "Calculated using our hybrid LLM engine."
      : report?.inference_mode === "local_onnx"
        ? "Calculated locally using our built-in FastEmbed ONNX model."
        : "Calculated from your saved coding and academic telemetry.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-h1 font-display font-bold">AI Score &amp; Company Match</h1>
            {report ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge
                    variant={report.inference_mode === "heuristic_fallback" ? "warning" : "default"}
                  >
                    {inferenceLabel}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">{inferenceTooltip}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
          <p className="text-sm text-[var(--muted-foreground)]">
            Evaluate your 0–100 placement score, compare against 65 hiring bars, and track your
            7-day plan.
          </p>
        </div>

        <Button
          loading={evaluateMutation.isPending}
          disabled={!isPremium}
          onClick={() => {
            playSound("click");
            evaluateMutation.mutate(selectedCompany?.slug, {
              onSuccess: (res) => {
                if (res.overall_score >= 75) {
                  playSound("celebrate");
                  void fireConfetti("subtle");
                }
              },
            });
          }}
        >
          <Sparkles className="h-4 w-4" />
          <span>Run AI Readiness Check (10 credits)</span>
        </Button>
      </div>

      {billing && !isPremium ? (
        <PremiumGateBanner
          featureName="AI Score & Company Matching"
          expiredAt={billing.premium_expires_at}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your Composite Placement Score</CardTitle>
            <CardDescription>
              Weighted across DSA (40%), Semantic Match (25%), CS Core (15%), Aptitude (10%), and
              Interview (10%).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-around">
            {reportLoading ? (
              <Skeleton className="h-44 w-full" />
            ) : (
              <>
                <ReadinessGauge
                  score={report?.overall_score}
                  previousScore={
                    history && history.length >= 2
                      ? (history[history.length - 2]?.overall_score ?? null)
                      : null
                  }
                />
                <div className="w-full max-w-xs space-y-2.5">
                  {report ? (
                    [
                      ["DSA Strength", report.component_scores.dsa],
                      ["CS Fundamentals", report.component_scores.cs],
                      ["Aptitude", report.component_scores.aptitude],
                      ["Mock Interview", report.component_scores.interview],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--muted-foreground)]">{label}</span>
                          <span className="font-mono-num font-semibold">
                            {Math.round(Number(val))}%
                          </span>
                        </div>
                        <Progress value={Number(val)} className="h-1.5" />
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Run an AI Readiness Check to populate your 5-pillar score breakdown.
                    </p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Company Tier Probabilities</CardTitle>
            <CardDescription>Estimated interview-readiness probability by tier</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!report ? (
              <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                Run an AI Readiness Check to view tier probabilities.
              </p>
            ) : (
              Object.entries(report.tier_probabilities ?? {}).map(([tier, prob]) => {
                const pct = Math.round(prob * 100);
                return (
                  <div key={tier} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{tier}</span>
                      <span className="font-mono-num text-[var(--muted-foreground)]">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>65 Top Companies Match</CardTitle>
            <CardDescription>
              URL-synced company explorer powered by pgvector semantic benchmarks
            </CardDescription>
          </div>
          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={companySearch}
              inputMode="search"
              onChange={(e) => {
                setCompanySearch(e.target.value);
                updateUrlParam("q", e.target.value);
              }}
              placeholder="Search company..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent>
          {!isPremium ? (
            <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
              Activate an AI Pass to inspect your semantic match across all 15 companies.
            </p>
          ) : matchLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {filteredCompanies.map((company) => {
                  const active = selectedCompany?.slug === company.slug;
                  return (
                    <button
                      key={company.slug}
                      type="button"
                      onClick={() => {
                        setSelectedSlug(company.slug);
                        updateUrlParam("company", company.slug);
                        playSound("click");
                      }}
                      className={`flex w-full items-center justify-between rounded-[var(--radius-inner)] border px-3 py-2 text-left text-xs transition-all ${
                        active
                          ? "border-[var(--primary)] bg-[var(--primary-soft)]"
                          : "border-[var(--border)] bg-[var(--surface)]/70 hover:bg-[var(--card)]"
                      }`}
                    >
                      <div>
                        <p className="font-semibold">{company.name}</p>
                        <p className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                          {company.tier.replace("_", " ")}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-[var(--primary)]">
                        {Math.round(company.match_score)}%
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]/70 p-4 lg:col-span-2">
                {selectedCompany ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold">{selectedCompany.name}</h3>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">
                          Target Bar: {selectedCompany.min_readiness} / 100
                        </p>
                      </div>
                      <Badge variant="default" className="font-mono-num text-sm">
                        <RollingNumber value={Math.round(selectedCompany.match_score)} suffix="% Match" />
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="mb-2 text-xs font-semibold text-[var(--success)]">
                          Your Strengths ({selectedCompany.matched_strengths.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedCompany.matched_strengths.length > 0 ? (
                            selectedCompany.matched_strengths.map((s) => (
                              <Badge key={s} variant="success">
                                {s}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--muted-foreground)]">
                              Keep practicing core topics to build strengths.
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-xs font-semibold text-[var(--danger)]">
                          Topics to Improve ({selectedCompany.missing_gaps.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedCompany.missing_gaps.length > 0 ? (
                            selectedCompany.missing_gaps.map((gap) => (
                              <Badge key={gap} variant="danger">
                                {gap}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--success)]">
                              All key benchmark topics covered!
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                    Select a company on the left to inspect strengths and gaps.
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Your 7-Day Action Plan</CardTitle>
                <CardDescription>
                  Optimistic checkboxes save automatically as you complete each day
                </CardDescription>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[var(--success)]">
                {completedCount}/{tasks.length} ({planProgress}%)
              </span>
            </div>
            <Progress value={planProgress} className="mt-2 h-1.5" />
          </CardHeader>
          <CardContent className="space-y-4">
            {tasks.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                Run an AI Readiness Check to generate your 7-day study plan.
              </p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
                  <button
                    key={task.task_id}
                    type="button"
                    onClick={() => {
                      if (!report) return;
                      const nextCompleted = !task.completed;
                      playSound(nextCompleted ? "pop" : "click");
                      triggerHaptic(10);
                      if (nextCompleted && completedCount + 1 === tasks.length) {
                        playSound("celebrate");
                        void fireConfetti("celebration");
                      }
                      toggleTaskMutation.mutate({
                        evalId: report.id,
                        taskId: task.task_id,
                        completed: nextCompleted,
                      });
                    }}
                    className="flex w-full items-start gap-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/75 px-3 py-2.5 text-left transition-colors hover:border-[var(--primary)]/50"
                  >
                    {task.completed ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium ${
                          task.completed ? "line-through text-[var(--muted-foreground)]" : ""
                        }`}
                      >
                        Day {task.day}: {task.title}
                      </p>
                      <p className="font-mono-num mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                        {task.topic} · {task.estimated_minutes} min
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="border-t border-[var(--border)] pt-3">
              <FileDropzone
                label="Preview a resume or study checklist (.md, .txt) alongside your gaps"
                accept=".md,.txt,.json"
                onFileLoaded={() => playSound("pop")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Score Progress Over Time</CardTitle>
            <CardDescription>How your composite placement score has evolved</CardDescription>
          </CardHeader>
          <CardContent>
            <RatingTrendChart data={historyData} color="var(--success)" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AiAnalysisPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AiAnalysisInner />
    </Suspense>
  );
}
