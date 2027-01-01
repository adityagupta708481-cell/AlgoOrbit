"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type {
  CodeChefDetailResponse,
  CodeforcesDetailResponse,
  ConnectPlatformsRequest,
  GitHubDetailResponse,
  HackerRankDetailResponse,
  LeetCodeDetailResponse,
  PlatformConnectionResponse,
  PlatformSummaryResponse,
  SyncStatusResponse,
  SyncTriggerResponse,
} from "@/api/types";

export const PLATFORM_KEYS = {
  all: ["platforms"] as const,
  status: ["platforms", "status"] as const,
  summary: ["platforms", "summary"] as const,
  leetcode: ["platforms", "leetcode"] as const,
  codeforces: ["platforms", "codeforces"] as const,
  codechef: ["platforms", "codechef"] as const,
  hackerrank: ["platforms", "hackerrank"] as const,
  github: ["platforms", "github"] as const,
};

export function useSyncStatus() {
  const queryClient = useQueryClient();
  const wasSyncingRef = useRef(false);

  const query = useQuery({
    queryKey: PLATFORM_KEYS.status,
    queryFn: () => apiRequest<SyncStatusResponse>("/api/v1/platforms/status"),
    refetchInterval: (q) => {
      const data = q.state.data;
      if (!data) return false;
      const active =
        data.is_syncing ||
        (data.connections ?? []).some(
          (c) => c.sync_status === "queued" || c.sync_status === "syncing",
        );
      return active ? 5000 : false;
    },
  });

  const isSyncing =
    query.data?.is_syncing ||
    (query.data?.connections ?? []).some(
      (c) => c.sync_status === "queued" || c.sync_status === "syncing",
    ) ||
    false;

  useEffect(() => {
    if (wasSyncingRef.current && !isSyncing) {
      void queryClient.invalidateQueries({ queryKey: PLATFORM_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ["ai"] });
      void queryClient.invalidateQueries({ queryKey: ["revisions"] });
      toast.success("Platform sync finished. Metrics updated.");
    }
    wasSyncingRef.current = isSyncing;
  }, [isSyncing, queryClient]);

  return { ...query, isSyncing };
}

export function usePlatformSummary() {
  return useQuery({
    queryKey: PLATFORM_KEYS.summary,
    queryFn: () => apiRequest<PlatformSummaryResponse>("/api/v1/platforms/summary"),
  });
}

export function useLeetCodeDetail() {
  return useQuery({
    queryKey: PLATFORM_KEYS.leetcode,
    queryFn: () => apiRequest<LeetCodeDetailResponse>("/api/v1/platforms/leetcode"),
  });
}

export function useCodeforcesDetail() {
  return useQuery({
    queryKey: PLATFORM_KEYS.codeforces,
    queryFn: () => apiRequest<CodeforcesDetailResponse>("/api/v1/platforms/codeforces"),
  });
}

export function useCodeChefDetail() {
  return useQuery({
    queryKey: PLATFORM_KEYS.codechef,
    queryFn: () => apiRequest<CodeChefDetailResponse>("/api/v1/platforms/codechef"),
  });
}

export function useHackerRankDetail() {
  return useQuery({
    queryKey: PLATFORM_KEYS.hackerrank,
    queryFn: () => apiRequest<HackerRankDetailResponse>("/api/v1/platforms/hackerrank"),
  });
}

export function useGitHubDetail() {
  return useQuery({
    queryKey: PLATFORM_KEYS.github,
    queryFn: () => apiRequest<GitHubDetailResponse>("/api/v1/platforms/github"),
  });
}

export function useConnectPlatforms() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConnectPlatformsRequest) =>
      apiRequest<PlatformConnectionResponse[]>("/api/v1/platforms/connect", {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLATFORM_KEYS.all });
      toast.success("Coding platform handles saved.");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to save platform handles.");
    },
  });
}

export function useSyncAllPlatforms() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (force: boolean) =>
      apiRequest<SyncTriggerResponse>(
        force ? "/api/v1/platforms/sync-all?force=true" : "/api/v1/platforms/sync-all",
        { method: "POST" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLATFORM_KEYS.status });
      toast.info("Background sync queued across connected platforms.");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Unable to start sync.");
    },
  });
}
