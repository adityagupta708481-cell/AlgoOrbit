"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type {
  AptitudeCategory,
  AptitudeStatsResponse,
  CsTopicResponse,
  CsTopicsOverviewResponse,
  CsTopicStatus,
  RevisionItemResponse,
} from "@/api/types";
import { DASHBOARD_KEYS } from "@/api/queries/dashboard";

export const ACADEMIC_KEYS = {
  csTopics: ["academics", "cs-topics"] as const,
  aptitudeStats: ["academics", "aptitude-stats"] as const,
};

export function useCsTopics() {
  return useQuery({
    queryKey: ACADEMIC_KEYS.csTopics,
    queryFn: () => apiRequest<CsTopicsOverviewResponse>("/api/v1/cs/topics"),
  });
}

export function useUpdateCsTopicOptimistic() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      topicId,
      status,
      notes,
    }: {
      topicId: string;
      status?: CsTopicStatus;
      notes?: string;
    }) =>
      apiRequest<CsTopicResponse>(`/api/v1/cs/topics/${topicId}`, {
        method: "PATCH",
        body: {
          ...(status !== undefined ? { status } : {}),
          ...(notes !== undefined ? { notes } : {}),
        },
      }),
    onMutate: async ({ topicId, status, notes }) => {
      await queryClient.cancelQueries({ queryKey: ACADEMIC_KEYS.csTopics });
      const prev = queryClient.getQueryData<CsTopicsOverviewResponse>(
        ACADEMIC_KEYS.csTopics,
      );
      if (prev) {
        queryClient.setQueryData<CsTopicsOverviewResponse>(ACADEMIC_KEYS.csTopics, {
          ...prev,
          subjects: prev.subjects.map((group) => ({
            ...group,
            topics: group.topics.map((t) =>
              t.id === topicId
                ? {
                    ...t,
                    status: status ?? t.status,
                    notes: notes ?? t.notes,
                  }
                : t,
            ),
          })),
        });
      }
      return { prev };
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(ACADEMIC_KEYS.csTopics, ctx.prev);
      }
      toast.error(err.message || "Failed to update CS topic.");
    },
    onSuccess: () => {
      toast.success("CS topic updated.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ACADEMIC_KEYS.csTopics });
    },
  });
}

export function useAptitudeStats() {
  return useQuery({
    queryKey: ACADEMIC_KEYS.aptitudeStats,
    queryFn: () => apiRequest<AptitudeStatsResponse>("/api/v1/aptitude/stats"),
  });
}

export function useSubmitAptitude() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      category: AptitudeCategory;
      attempted: number;
      correct: number;
      avg_time_seconds: number;
    }) =>
      apiRequest("/api/v1/aptitude/submit", {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ACADEMIC_KEYS.aptitudeStats });
      toast.success("Aptitude practice set logged.");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to log aptitude session.");
    },
  });
}

export function useCreateRevision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { topic_name: string; category: string }) =>
      apiRequest<RevisionItemResponse>("/api/v1/revisions", {
        method: "POST",
        body: payload,
      }),
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEYS.revisionsDue });
      toast.success(`Added "${item.topic_name}" to your revision queue.`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to add revision topic.");
    },
  });
}
