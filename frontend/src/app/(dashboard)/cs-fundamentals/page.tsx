"use client";

import { Suspense, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ChevronUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import type { AptitudeCategory, CsTopicStatus } from "@/api/types";
import {
  useAptitudeStats,
  useCsTopics,
  useSubmitAptitude,
  useUpdateCsTopicOptimistic,
} from "@/api/queries/academics";
import { DifficultyBarChart, type BarDatum } from "@/components/charts/PlatformCharts";
import {
  FileDropzone,
  RollingNumber,
  SPRING_SNAPPY,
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti, triggerHaptic } from "@/lib/utils";

const STATUS_OPTIONS: ReadonlyArray<{ value: CsTopicStatus; label: string }> = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "revised", label: "Revised" },
  { value: "mastered", label: "Mastered" },
];

const APTITUDE_CATEGORIES: readonly AptitudeCategory[] = [
  "Quantitative",
  "Logical",
  "Verbal",
  "Data Interpretation",
];

function CsFundamentalsInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { playSound } = usePreferences();

  const { data: csOverview, isLoading: csLoading } = useCsTopics();
  const { data: aptStats, isLoading: aptLoading } = useAptitudeStats();
  const updateTopicMutation = useUpdateCsTopicOptimistic();
  const submitAptMutation = useSubmitAptitude();

  const activeSubject = searchParams.get("subject") ?? "DBMS";
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [autosaveState, setAutosaveState] = useState<Record<string, "idle" | "saving" | "saved">>(
    {},
  );
  const autosaveTimersRef = useRef<Record<string, number>>({});

  const [aptModalOpen, setAptModalOpen] = useState(false);
  const [aptCategory, setAptCategory] = useState<AptitudeCategory>("Quantitative");
  const [attempted, setAttempted] = useState("20");
  const [correct, setCorrect] = useState("16");
  const [avgTime, setAvgTime] = useState("45");

  const handleTabChange = (subject: string) => {
    playSound("click");
    const params = new URLSearchParams(searchParams.toString());
    params.set("subject", subject);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleStatusChange = (
    topicId: string,
    topicName: string,
    prevStatus: CsTopicStatus,
    nextStatus: CsTopicStatus,
  ) => {
    triggerHaptic(10);
    if (nextStatus === "mastered") {
      playSound("celebrate");
      void fireConfetti("subtle");
    } else {
      playSound("pop");
    }

    updateTopicMutation.mutate(
      { topicId, status: nextStatus },
      {
        onSuccess: () => {
          toast.success(`Marked "${topicName}" as ${nextStatus.replace("_", " ")}`, {
            action: {
              label: "Undo",
              onClick: () => {
                updateTopicMutation.mutate({ topicId, status: prevStatus });
              },
            },
          });
        },
      },
    );
  };

  const scheduleNotesAutosave = (topicId: string, value: string) => {
    setNotesDraft((prev) => ({ ...prev, [topicId]: value }));
    setAutosaveState((prev) => ({ ...prev, [topicId]: "saving" }));
    if (autosaveTimersRef.current[topicId]) {
      window.clearTimeout(autosaveTimersRef.current[topicId]);
    }
    autosaveTimersRef.current[topicId] = window.setTimeout(() => {
      updateTopicMutation.mutate(
        { topicId, notes: value },
        {
          onSuccess: () => {
            setAutosaveState((prev) => ({ ...prev, [topicId]: "saved" }));
          },
          onError: () => {
            setAutosaveState((prev) => ({ ...prev, [topicId]: "idle" }));
          },
        },
      );
    }, 900);
  };

  const accuracyBars: BarDatum[] = (aptStats?.categories ?? []).map((c) => ({
    label: c.category === "Data Interpretation" ? "Data Interp." : c.category,
    value: Math.round(c.average_accuracy),
  }));

  const speedBars: BarDatum[] = (aptStats?.categories ?? []).map((c) => ({
    label: c.category === "Data Interpretation" ? "Data Interp." : c.category,
    value: Math.round(c.average_time_seconds),
  }));

  const handleAptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const attNum = Number.parseInt(attempted, 10);
    const corNum = Number.parseInt(correct, 10);
    const timeNum = Number.parseFloat(avgTime);
    if (Number.isNaN(attNum) || Number.isNaN(corNum) || Number.isNaN(timeNum)) return;

    await submitAptMutation.mutateAsync({
      category: aptCategory,
      attempted: attNum,
      correct: corNum,
      avg_time_seconds: timeNum,
    });
    playSound("success");
    setAptModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h1 font-display font-bold">CS Subjects &amp; Aptitude</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Track 32 DBMS, OS, CN, and OOP chapters with autosaving notes and aptitude analytics.
          </p>
        </div>
        <Badge variant="default" className="font-mono-num text-xs">
          Completed:{" "}
          <RollingNumber value={Math.round(csOverview?.overall_completion_percentage ?? 0)} suffix="%" />
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Core CS Subjects</CardTitle>
          <CardDescription>
            Tabs sync to the URL. Status changes support 1-click Undo, and notes autosave as you
            type.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {csLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <Tabs value={activeSubject} onValueChange={handleTabChange}>
              <TabsList className="flex flex-wrap">
                {(csOverview?.subjects ?? []).map((group) => (
                  <TabsTrigger key={group.subject} value={group.subject}>
                    <span>{group.subject}</span>
                    <span className="font-mono-num ml-1.5 text-[10px] opacity-75">
                      {Math.round(group.completion_percentage)}%
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>

              {(csOverview?.subjects ?? []).map((group) => (
                <TabsContent key={group.subject} value={group.subject} className="mt-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                    <span>{group.subject} Chapter Progress</span>
                    <span className="font-mono-num font-semibold text-[var(--foreground)]">
                      {Math.round(group.completion_percentage)}%
                    </span>
                  </div>
                  <Progress value={group.completion_percentage} className="h-2" />

                  <div className="divide-y divide-[var(--border)] rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/55">
                    {group.topics.map((topic) => {
                      const isExpanded = expandedTopicId === topic.id;
                      const currentNote = notesDraft[topic.id] ?? topic.notes ?? "";
                      const saveStatus = autosaveState[topic.id] ?? "idle";

                      return (
                        <div key={topic.id} className="p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTopicId(isExpanded ? null : topic.id)
                              }
                              className="flex min-w-0 items-center gap-2 text-left text-sm font-medium hover:text-[var(--primary)]"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                              )}
                              <span className="truncate">{topic.topic_name}</span>
                            </button>

                            <Select
                              value={topic.status}
                              onValueChange={(val) =>
                                handleStatusChange(
                                  topic.id,
                                  topic.topic_name,
                                  topic.status,
                                  val as CsTopicStatus,
                                )
                              }
                            >
                              <SelectTrigger className="h-8 w-36 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STATUS_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <AnimatePresence initial={false}>
                            {isExpanded ? (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={SPRING_SNAPPY}
                                className="overflow-hidden"
                              >
                                <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
                                  <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                                    <span>Personal Study Notes (Markdown supported)</span>
                                    <span className="font-mono-num inline-flex items-center gap-1">
                                      {saveStatus === "saving" ? (
                                        <>
                                          <Loader2 className="h-3 w-3 animate-spin text-[var(--primary)]" />
                                          <span>Autosaving...</span>
                                        </>
                                      ) : saveStatus === "saved" ? (
                                        <>
                                          <Check className="h-3 w-3 text-[var(--success)]" />
                                          <span className="text-[var(--success)]">Saved</span>
                                        </>
                                      ) : (
                                        <span>Autosaves automatically</span>
                                      )}
                                    </span>
                                  </div>

                                  <textarea
                                    rows={4}
                                    value={currentNote}
                                    onChange={(e) =>
                                      scheduleNotesAutosave(topic.id, e.target.value)
                                    }
                                    placeholder="Write key formulas, interview definitions, or tricky edge cases..."
                                    className="w-full rounded-[var(--radius-inner)] border border-[var(--border-strong)] bg-[var(--card)] p-3 text-xs leading-relaxed text-[var(--foreground)] focus-visible:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30"
                                  />

                                  <FileDropzone
                                    label="Import .md or .txt notes into this chapter"
                                    accept=".md,.txt"
                                    onFileLoaded={(file) => {
                                      const merged = currentNote
                                        ? `${currentNote}\n\n--- ${file.name} ---\n${file.previewText}`
                                        : file.previewText;
                                      scheduleNotesAutosave(topic.id, merged);
                                    }}
                                  />
                                </div>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </CardContent>
      </Card>

      {/* Aptitude Section */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Aptitude Practice Analytics</CardTitle>
            <CardDescription>
              Log Quantitative, Logical, Verbal, and Data Interpretation test sets.
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setAptModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Log Aptitude Set</span>
          </Button>
        </CardHeader>
        <CardContent>
          {aptLoading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/60 p-4">
                <p className="mb-2 text-xs font-semibold">Average Accuracy (%)</p>
                <DifficultyBarChart data={accuracyBars} color="var(--success)" />
              </div>
              <div className="rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/60 p-4">
                <p className="mb-2 text-xs font-semibold">Average Time per Question (sec)</p>
                <DifficultyBarChart data={speedBars} color="var(--primary)" />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={aptModalOpen} onOpenChange={setAptModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Aptitude Practice Session</DialogTitle>
            <DialogDescription>
              Record your score and pacing to update your placement aptitude telemetry.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleAptSubmit(e)} className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Category</label>
              <Select
                value={aptCategory}
                onValueChange={(v) => setAptCategory(v as AptitudeCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APTITUDE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="apt-att" className="text-xs font-medium">
                  Attempted
                </label>
                <Input
                  id="apt-att"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={attempted}
                  onChange={(e) => setAttempted(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="apt-cor" className="text-xs font-medium">
                  Correct
                </label>
                <Input
                  id="apt-cor"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={correct}
                  onChange={(e) => setCorrect(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="apt-time" className="text-xs font-medium">
                  Avg Sec
                </label>
                <Input
                  id="apt-time"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  value={avgTime}
                  onChange={(e) => setAvgTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAptModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={submitAptMutation.isPending}>
                Save Session
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CsFundamentalsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CsFundamentalsInner />
    </Suspense>
  );
}
