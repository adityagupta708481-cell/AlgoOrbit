"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";

import { useLeetCodeDetail } from "@/api/queries/platforms";
import { PlatformEmptyState } from "@/components/platforms/PlatformEmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRelativeTime } from "@/lib/utils";

interface TagEntry {
  tag?: string;
  canonical?: string;
  solved?: number;
}

interface RecentSub {
  id?: string;
  title?: string;
  title_slug?: string;
  timestamp?: string;
}

export default function LeetCodeDetailPage() {
  const { data, isLoading } = useLeetCodeDetail();
  const [tagSearch, setTagSearch] = useState("");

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
        platformName="LeetCode"
        description="Add your LeetCode username to see your Easy, Medium, and Hard problems solved, contest rating, topics, and recent solutions."
      />
    );
  }

  const total = Math.max(1, data.total_solved);
  const easyPct = Math.round((data.easy_solved / total) * 100);
  const mediumPct = Math.round((data.medium_solved / total) * 100);
  const hardPct = Math.round((data.hard_solved / total) * 100);

  const tagCategories = data.tag_categories ?? {};
  const recentSubs = (data.recent_submissions ?? []) as RecentSub[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge variant="warning" className="font-mono-num">
            @{data.connection.username}
          </Badge>
          <a
            href={`https://leetcode.com/u/${data.connection.username}/`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Open on LeetCode <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
          Updated {formatRelativeTime(data.connection.last_synced_at)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Total Solved</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.total_solved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Contest Rating</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">
              {data.contest_rating ? Math.round(data.contest_rating) : "—"}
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
            <p className="text-xs text-[var(--muted-foreground)]">Hard Solved</p>
            <p className="font-mono-num mt-1 text-2xl font-bold text-[#F43F5E]">
              {data.hard_solved}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Problems by Difficulty</CardTitle>
          <CardDescription>Easy, Medium, and Hard problems you have solved</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface)]">
            <div style={{ width: `${easyPct}%` }} className="bg-[#10B981]" />
            <div style={{ width: `${mediumPct}%` }} className="bg-[#F59E0B]" />
            <div style={{ width: `${hardPct}%` }} className="bg-[#F43F5E]" />
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <span className="font-medium text-[#10B981]">Easy</span>
              <p className="font-mono-num mt-0.5 font-semibold">
                {data.easy_solved} ({easyPct}%)
              </p>
            </div>
            <div>
              <span className="font-medium text-[#F59E0B]">Medium</span>
              <p className="font-mono-num mt-0.5 font-semibold">
                {data.medium_solved} ({mediumPct}%)
              </p>
            </div>
            <div>
              <span className="font-medium text-[#F43F5E]">Hard</span>
              <p className="font-mono-num mt-0.5 font-semibold">
                {data.hard_solved} ({hardPct}%)
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Topics Solved</CardTitle>
              <CardDescription>Basic, Medium, and Advanced topics</CardDescription>
            </div>
            <Input
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              placeholder="Search topic..."
              className="h-8 w-36 text-xs"
            />
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="fundamental">
              <TabsList>
                <TabsTrigger value="fundamental">Basic</TabsTrigger>
                <TabsTrigger value="intermediate">Medium</TabsTrigger>
                <TabsTrigger value="advanced">Advanced</TabsTrigger>
              </TabsList>
              {(["fundamental", "intermediate", "advanced"] as const).map((tier) => {
                const rawList = (tagCategories[tier] ?? []) as TagEntry[];
                const filtered = rawList.filter((item) =>
                  !tagSearch.trim()
                    ? true
                    : (item.tag ?? "").toLowerCase().includes(tagSearch.trim().toLowerCase()),
                );
                return (
                  <TabsContent key={tier} value={tier}>
                    {filtered.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                        No matching topics found.
                      </p>
                    ) : (
                      <div className="max-h-56 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                        {filtered.map((item) => (
                          <div
                            key={`${tier}-${item.tag ?? "unknown"}`}
                            className="flex items-center justify-between py-2"
                          >
                            <span>{item.tag}</span>
                            <span className="font-mono-num font-semibold">{item.solved ?? 0}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recently Solved Problems</CardTitle>
            <CardDescription>Your latest accepted LeetCode solutions</CardDescription>
          </CardHeader>
          <CardContent>
            {recentSubs.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                No recent solutions found yet.
              </p>
            ) : (
              <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto text-xs">
                {recentSubs.map((sub, idx) => (
                  <div key={sub.id ?? idx} className="flex items-center justify-between py-2.5">
                    <a
                      href={`https://leetcode.com/problems/${sub.title_slug ?? ""}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium hover:text-[var(--primary)]"
                    >
                      {sub.title ?? "Untitled"}
                    </a>
                    <span className="font-mono-num text-[var(--muted-foreground)]">
                      {sub.timestamp
                        ? new Date(Number(sub.timestamp) * 1000).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
