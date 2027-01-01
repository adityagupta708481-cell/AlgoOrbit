"use client";

import { ExternalLink } from "lucide-react";

import { useCodeChefDetail } from "@/api/queries/platforms";
import { RatingTrendChart, type RatingTrendDatum } from "@/components/charts/PlatformCharts";
import { PlatformEmptyState } from "@/components/platforms/PlatformEmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/utils";

interface CcContestEntry {
  code?: string;
  name?: string;
  rating?: number | null;
  rank?: number | null;
  end_date?: string;
}

export default function CodeChefDetailPage() {
  const { data, isLoading } = useCodeChefDetail();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!data || !data.connected || !data.connection) {
    return (
      <PlatformEmptyState
        platformName="CodeChef"
        description="Add your CodeChef username to see your star rating (1★–7★), global and country rank, problems solved, and past contests."
      />
    );
  }

  const contests = (data.contest_history ?? []) as CcContestEntry[];
  const trendData: RatingTrendDatum[] = contests
    .filter((c) => typeof c.rating === "number")
    .slice(-20)
    .map((c, idx) => ({
      label: c.code || `#${idx + 1}`,
      rating: c.rating ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge variant="success" className="font-mono-num">
            @{data.connection.username}
          </Badge>
          {data.rank_title ? (
            <Badge variant="warning" className="font-mono-num">
              {data.rank_title}
            </Badge>
          ) : null}
          <a
            href={`https://www.codechef.com/users/${data.connection.username}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Open on CodeChef <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
          Updated {formatRelativeTime(data.connection.last_synced_at)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Current Rating</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">
              {data.contest_rating ? Math.round(data.contest_rating) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Best Rating</p>
            <p className="font-mono-num mt-1 text-2xl font-bold text-[#10B981]">
              {data.max_rating ? Math.round(data.max_rating) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Global Rank</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">
              {data.global_rank ? `#${data.global_rank.toLocaleString()}` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Country Rank</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">
              {data.country_rank ? `#${data.country_rank.toLocaleString()}` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Problems Solved</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.total_solved}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contest Rating History</CardTitle>
            <CardDescription>How your CodeChef rating changed over time</CardDescription>
          </CardHeader>
          <CardContent>
            <RatingTrendChart data={trendData} color="#10B981" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Contests</CardTitle>
            <CardDescription>Your rating and rank in recent contests</CardDescription>
          </CardHeader>
          <CardContent>
            {contests.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                No rated CodeChef contests found yet.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="py-2 font-medium">Contest</th>
                      <th className="py-2 text-right font-medium">Rating</th>
                      <th className="py-2 text-right font-medium">Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {[...contests].reverse().slice(0, 15).map((contest, idx) => (
                      <tr key={`${contest.code ?? idx}`}>
                        <td className="py-2 font-medium">{contest.name || contest.code || "Contest"}</td>
                        <td className="font-mono-num py-2 text-right">{contest.rating ?? "—"}</td>
                        <td className="font-mono-num py-2 text-right text-[var(--muted-foreground)]">
                          {contest.rank ? `#${contest.rank}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
