"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ApiError, apiRequest } from "@/api/client";
import type {
  AiEvaluationResponse,
  AiHistoryPoint,
  RevisionDueResponse,
  RevisionItemResponse,
  RevisionPerformance,
} from "@/api/types";

export const DASHBOARD_KEYS = {
  aiLatest: ["ai", "latest-report"] as const,
  aiHistory: ["ai", "history"] as const,
  revisionsDue: ["revisions", "due"] as const,
};

export function useLatestAiReport() {
  return useQuery({
    queryKey: DASHBOARD_KEYS.aiLatest,
    queryFn: async (): Promise<AiEvaluationResponse | null> => {
      try {
        return await apiRequest<AiEvaluationResponse>("/api/v1/ai/latest-report");
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
  });
}

export function useAiHistory() {
  return useQuery({
    queryKey: DASHBOARD_KEYS.aiHistory,
    queryFn: () => apiRequest<AiHistoryPoint[]>("/api/v1/ai/history"),
  });
}

export function useDueRevisions() {
  return useQuery({
    queryKey: DASHBOARD_KEYS.revisionsDue,
    queryFn: () => apiRequest<RevisionDueResponse>("/api/v1/revisions/due"),
  });
}

export function useLogRevisionOptimistic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      itemId,
      performance,
    }: {
      itemId: string;
      performance: RevisionPerformance;
    }) =>
      apiRequest<RevisionItemResponse>(`/api/v1/revisions/${itemId}/log`, {
        method: "POST",
        body: { performance },
      }),
    onMutate: async ({ itemId }) => {
      await queryClient.cancelQueries({ queryKey: DASHBOARD_KEYS.revisionsDue });
      const previous = queryClient.getQueryData<RevisionDueResponse>(
        DASHBOARD_KEYS.revisionsDue,
      );

      if (previous) {
        const remaining = previous.due_today.filter((item) => item.id !== itemId);
        const overdueCount = remaining.filter((item) => item.is_overdue).length;
        queryClient.setQueryData<RevisionDueResponse>(DASHBOARD_KEYS.revisionsDue, {
          ...previous,
          due_today: remaining,
          overdue_count: overdueCount,
          total_due: remaining.length,
        });
      }

      return { previous };
    },
    onError: (err: Error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(DASHBOARD_KEYS.revisionsDue, context.previous);
      }
      toast.error(err.message || "Failed to log revision.");
    },
    onSuccess: (updated) => {
      toast.success(
        `Scheduled "${updated.topic_name}" in ${updated.interval_days} day${updated.interval_days === 1 ? "" : "s"}.`,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.revisionsDue });
    },
  });
}
