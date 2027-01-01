"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type {
  AiEvaluationResponse,
  CompanyMatchResponse,
  InterviewEvalResponse,
  InterviewQuestionItem,
} from "@/api/types";
import { BILLING_KEYS } from "@/api/queries/billing";
import { DASHBOARD_KEYS } from "@/api/queries/dashboard";

export const AI_KEYS = {
  companies: ["ai", "companies"] as const,
  companyMatch: ["ai", "company-match"] as const,
  questions: (category?: string) => ["ai", "interview-questions", category ?? "ALL"] as const,
};

export function useCompanyMatches(enabled = true) {
  return useQuery({
    queryKey: AI_KEYS.companyMatch,
    queryFn: () =>
      apiRequest<CompanyMatchResponse>("/api/v1/ai/company-match", {
        method: "POST",
        body: {},
      }),
    enabled,
  });
}

export function useRunAiEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetCompanySlug?: string) =>
      apiRequest<AiEvaluationResponse>("/api/v1/ai/evaluate", {
        method: "POST",
        body: targetCompanySlug ? { target_company_slug: targetCompanySlug } : {},
        timeoutMs: 45_000,
      }),
    onSuccess: (report) => {
      queryClient.setQueryData(DASHBOARD_KEYS.aiLatest, report);
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.aiHistory });
      void queryClient.invalidateQueries({ queryKey: AI_KEYS.companyMatch });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.revisionsDue });
      void queryClient.invalidateQueries({ queryKey: BILLING_KEYS.status });
      toast.success(`Readiness evaluated: ${Math.round(report.overall_score)}/100 (-10 credits)`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to run AI evaluation.");
    },
  });
}

export function useToggleActionPlanTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      evalId,
      taskId,
      completed,
    }: {
      evalId: string;
      taskId: string;
      completed: boolean;
    }) =>
      apiRequest<AiEvaluationResponse>(
        `/api/v1/ai/action-plan/${evalId}/tasks/${taskId}`,
        {
          method: "PATCH",
          body: { completed },
        },
      ),
    onMutate: async ({ taskId, completed }) => {
      await queryClient.cancelQueries({ queryKey: DASHBOARD_KEYS.aiLatest });
      const prev = queryClient.getQueryData<AiEvaluationResponse | null>(
        DASHBOARD_KEYS.aiLatest,
      );
      if (prev) {
        queryClient.setQueryData<AiEvaluationResponse>(DASHBOARD_KEYS.aiLatest, {
          ...prev,
          action_plan: prev.action_plan.map((t) =>
            t.task_id === taskId ? { ...t, completed } : t,
          ),
        });
      }
      return { prev };
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(DASHBOARD_KEYS.aiLatest, ctx.prev);
      }
      toast.error(err.message || "Unable to update task status.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.aiLatest });
    },
  });
}

export function useInterviewQuestions(category?: string) {
  const queryString =
    category && category !== "ALL" ? `?category=${encodeURIComponent(category)}` : "";
  return useQuery({
    queryKey: AI_KEYS.questions(category),
    queryFn: () =>
      apiRequest<InterviewQuestionItem[]>(`/api/v1/ai/interview-questions${queryString}`),
  });
}

export function useEvaluateInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      question_id?: string;
      question_text?: string;
      user_answer: string;
    }) =>
      apiRequest<InterviewEvalResponse>("/api/v1/ai/interview-eval", {
        method: "POST",
        body: payload,
        timeoutMs: 45_000,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.aiLatest });
      void queryClient.invalidateQueries({ queryKey: BILLING_KEYS.status });
      toast.success(`Answer graded: ${Math.round(res.relevance_score)}/100 (-5 credits)`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to grade interview answer.");
    },
  });
}
