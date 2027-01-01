"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Clock, Play, RotateCcw, Send } from "lucide-react";

import type { InterviewEvalResponse, InterviewQuestionItem } from "@/api/types";
import { useEvaluateInterview, useInterviewQuestions } from "@/api/queries/ai";
import { useBillingStatus } from "@/api/queries/billing";
import { PremiumGateBanner } from "@/components/billing/PremiumGateBanner";
import { RollingNumber } from "@/components/craft/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti, triggerHaptic } from "@/lib/utils";

const CATEGORIES = ["ALL", "DSA", "DBMS", "OS", "CN", "OOP"] as const;

function MockInterviewInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { playSound } = usePreferences();

  const { data: billing } = useBillingStatus();
  const isPremium = billing?.is_premium_active ?? false;
  const initialCategory = searchParams.get("category") ?? "ALL";
  const [category, setCategory] = useState<string>(initialCategory);
  const { data: questions, isLoading } = useInterviewQuestions(category);
  const evaluateMutation = useEvaluateInterview();

  const [selectedQuestion, setSelectedQuestion] = useState<InterviewQuestionItem | null>(null);
  const [customMode, setCustomMode] = useState(false);
  const [customQuestion, setCustomQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [showHints, setShowHints] = useState(false);
  const [timerActive, setTimerActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [attempts, setAttempts] = useState<InterviewEvalResponse[]>([]);

  useEffect(() => {
    if (!selectedQuestion && questions && questions.length > 0) {
      setSelectedQuestion(questions[0] ?? null);
    }
  }, [questions, selectedQuestion]);

  useEffect(() => {
    if (!timerActive || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, secondsLeft]);

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    setCustomMode(false);
    playSound("click");
    const params = new URLSearchParams(searchParams.toString());
    if (cat === "ALL") {
      params.delete("category");
    } else {
      params.set("category", cat);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const latestResult = attempts[0] ?? null;

  const latestModeLabel =
    latestResult?.inference_mode === "hybrid_llm"
      ? "Smart AI"
      : latestResult?.inference_mode === "local_onnx"
        ? "Local AI"
        : "Quick Score";

  const handleSubmit = async () => {
    if (!isPremium || answer.trim().length < 10) return;
    triggerHaptic(12);
    const res = await evaluateMutation.mutateAsync({
      question_id: customMode ? undefined : selectedQuestion?.id,
      question_text: customMode ? customQuestion.trim() : undefined,
      user_answer: answer.trim(),
    });
    setAttempts((prev) => [res, ...prev]);
    setTimerActive(false);
    if (res.relevance_score >= 80) {
      playSound("celebrate");
      void fireConfetti("celebration");
    } else {
      playSound("success");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h1 font-display font-bold">Mock Interview Practice</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Practice 30 curated DSA &amp; CS questions with a 3-minute timer and instant AI rubric
            grading.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={secondsLeft < 30 ? "danger" : "secondary"}
            className="font-mono-num text-xs"
          >
            <Clock className="h-3 w-3" />
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              playSound("click");
              setTimerActive((prev) => !prev);
            }}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{timerActive ? "Pause Timer" : "Start Timer"}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Reset timer"
            onClick={() => {
              setTimerActive(false);
              setSecondsLeft(180);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {billing && !isPremium ? (
        <PremiumGateBanner
          featureName="AI Mock Interview Feedback"
          expiredAt={billing.premium_expires_at}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Question Bank</CardTitle>
              <Button
                size="sm"
                variant={customMode ? "default" : "outline"}
                onClick={() => setCustomMode((prev) => !prev)}
              >
                {customMode ? "Use Question Bank" : "Custom Question"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-1 pt-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    category === cat && !customMode
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {customMode ? (
              <div className="space-y-2">
                <label htmlFor="custom-q" className="text-xs font-medium">
                  Write Your Own Interview Question
                </label>
                <Input
                  id="custom-q"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  placeholder="e.g. Explain how a HashMap resolves collisions internally..."
                />
              </div>
            ) : isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : (
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {(Array.isArray(questions) ? questions : []).map((q) => {
                  const active = selectedQuestion?.id === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuestion(q);
                        setAnswer("");
                        playSound("click");
                      }}
                      className={`w-full rounded-[var(--radius-inner)] border p-3 text-left transition-colors ${
                        active
                          ? "border-[var(--primary)] bg-[var(--primary-soft)]"
                          : "border-[var(--border)] bg-[var(--surface)]/75 hover:bg-[var(--card)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="text-[10px]">
                          {q.category}
                        </Badge>
                        <span className="font-mono-num text-[10px] text-[var(--muted-foreground)]">
                          {q.difficulty}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-medium leading-relaxed">{q.question}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Your Answer</CardTitle>
                {!customMode && selectedQuestion ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowHints((prev) => !prev)}
                  >
                    {showHints ? "Hide Rubric Hints" : "Show Rubric Hints"}
                  </Button>
                ) : null}
              </div>
              <CardDescription>
                {customMode
                  ? customQuestion || "Type your question on the left."
                  : selectedQuestion?.question || "Pick a question on the left to begin."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {showHints && !customMode && selectedQuestion ? (
                <div className="flex flex-wrap gap-1.5 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] p-2.5">
                  <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                    Key rubric concepts:
                  </span>
                  {selectedQuestion.rubric_keywords.map((kw) => (
                    <Badge key={kw} variant="secondary" className="text-[10px]">
                      {kw}
                    </Badge>
                  ))}
                </div>
              ) : null}

              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={7}
                placeholder="Explain the core mechanism, time/space complexity, trade-offs, and edge cases..."
                className="w-full rounded-[var(--radius-inner)] border border-[var(--border-strong)] bg-[var(--surface)]/80 p-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30"
              />

              <div className="flex items-center justify-between">
                <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                  {answer.trim().split(/\s+/).filter(Boolean).length} words
                </span>
                <Button
                  loading={evaluateMutation.isPending}
                  onClick={() => void handleSubmit()}
                  disabled={
                    !isPremium ||
                    answer.trim().length < 10 ||
                    (customMode && customQuestion.trim().length < 10)
                  }
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Grade My Answer (5 credits)</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {latestResult ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>AI Rubric Feedback</CardTitle>
                  <CardDescription>Relevance &amp; concept coverage breakdown</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono-num text-[10px]">
                    {latestModeLabel}
                  </Badge>
                  <Badge
                    variant={
                      latestResult.relevance_score >= 75
                        ? "success"
                        : latestResult.relevance_score >= 50
                          ? "warning"
                          : "danger"
                    }
                    className="font-mono-num text-sm"
                  >
                    <RollingNumber value={Math.round(latestResult.relevance_score)} suffix=" / 100" />
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress value={latestResult.relevance_score} className="h-2" />
                <p className="text-sm leading-relaxed">{latestResult.feedback_summary}</p>

                {latestResult.missing_concepts.length > 0 ? (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-[var(--danger)]">
                      Concepts You Missed
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {latestResult.missing_concepts.map((c) => (
                        <Badge key={c} variant="danger">
                          {c}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {latestResult.sample_answer ? (
                  <div className="rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/80 p-3 text-xs leading-relaxed">
                    <p className="mb-1 font-semibold text-[var(--foreground)]">
                      Model Interview Answer
                    </p>
                    <p className="text-[var(--muted-foreground)]">{latestResult.sample_answer}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function MockInterviewPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <MockInterviewInner />
    </Suspense>
  );
}
