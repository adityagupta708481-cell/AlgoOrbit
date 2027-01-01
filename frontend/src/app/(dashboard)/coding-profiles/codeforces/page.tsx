"use client";

import { ExternalLink } from "lucide-react";

import { useCodeforcesDetail } from "@/api/queries/platforms";
import {
  DifficultyBarChart,
  RatingTrendChart,
  type BarDatum,
  type RatingTrendDatum,
} from "@/components/charts/PlatformCharts";
import { PlatformEmptyState } from "@/components/platforms/PlatformEmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/utils";

interface CfContestEntry {
  contest_name?: string;
  new_rating?: number;
}

interface CfSubmission {
  contest_id?: number;
  index?: string;
  name?: string;
  rating?: number | null;
  tags?: string[];
}

export default function CodeforcesDetailPage() {
  const { data, isLoading } = useCodeforcesDetail();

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
        platformName="Codeforces"
        description="Add your Codeforces username to see your rating progress, problem levels (800–2400+), solved topics, and recent solutions."
      />
    );
  }

  const contestHistory: RatingTrendDatum[] = ((data.contest_history ?? []) as CfContestEntry[])
    .filter((c) => typeof c.new_rating === "number")
    .slice(-20)
    .map((c, idx) => ({
      label: c.contest_name ? c.contest_name.slice(0, 14) : `#${idx + 1}`,
      rating: c.new_rating ?? 0,
    }));

  const difficultyBars: BarDatum[] = Object.entries(data.difficulty_distribution ?? {})
    .sort(([a], [b]) => {
      const na = Number.parseInt(a, 10);
      const nb = Number.parseInt(b, 10);
      if (Number.isNaN(na)) return 1;
      if (Number.isNaN(nb)) return -1;
      return na - nb;
    })
    .map(([label, value]) => ({ label, value }));

  const recentSubs = (data.recent_submissions ?? []) as CfSubmission[];
  const topTags = Object.entries(data.topic_counts ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge className="font-mono-num">@{data.connection.username}</Badge>
          {data.rank_title ? <Badge variant="success">{data.rank_title}</Badge> : null}
          <a
            href={`https://codeforces.com/profile/${data.connection.username}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Open on Codeforces <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
          Updated {formatRelativeTime(data.connection.last_synced_at)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            <p className="text-xs text-[var(--muted-foreground)]">Problems Solved</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.total_solved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Rank</p>
            <p className="mt-1 text-lg font-semibold">{data.rank_title ?? "Unrated"}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contest Rating History</CardTitle>
            <CardDescription>How your Codeforces rating changed over time</CardDescription>
          </CardHeader>
          <CardContent>
            <RatingTrendChart data={contestHistory} color="#F87171" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Problems by Rating Level</CardTitle>
            <CardDescription>Solved count from 800 to 2400+ difficulty</CardDescription>
          </CardHeader>
          <CardContent>
            <DifficultyBarChart data={difficultyBars} color="#F87171" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Topics Solved</CardTitle>
            <CardDescription>Your solved Codeforces topics</CardDescription>
          </CardHeader>
          <CardContent>
            {topTags.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                No topics found yet.
              </p>
            ) : (
              <div className="max-h-64 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                {topTags.map(([tag, count]) => (
                  <div key={tag} className="flex items-center justify-between py-2">
                    <span>{tag}</span>
                    <span className="font-mono-num font-semibold">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recently Solved Problems</CardTitle>
            <CardDescription>Your latest accepted solutions</CardDescription>
          </CardHeader>
          <CardContent>
            {recentSubs.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                No solved problems found yet.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="py-2 font-medium">Problem</th>
                      <th className="py-2 text-right font-medium">Rating</th>
                      <th className="py-2 text-right font-medium">Contest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {recentSubs.map((sub, idx) => (
                      <tr key={`${sub.contest_id ?? idx}-${sub.index ?? idx}`}>
                        <td className="py-2 font-medium">{sub.name ?? "Problem"}</td>
                        <td className="font-mono-num py-2 text-right">{sub.rating ?? "—"}</td>
                        <td className="font-mono-num py-2 text-right text-[var(--muted-foreground)]">
                          {sub.contest_id ? `${sub.contest_id}${sub.index ?? ""}` : "—"}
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
