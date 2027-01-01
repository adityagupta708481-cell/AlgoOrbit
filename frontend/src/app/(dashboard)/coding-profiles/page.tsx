"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUpDown, Search } from "lucide-react";

import { usePlatformSummary } from "@/api/queries/platforms";
import { TopicRadarChart, type TopicRadarDatum } from "@/components/charts/PlatformCharts";
import { OrbitEmptyIllustration } from "@/components/craft/Illustrations";
import { RollingNumber, SpotlightCard } from "@/components/craft/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const BENCHMARK_TOPICS = [
  "Arrays & Hashing",
  "Dynamic Programming",
  "Graphs",
  "Trees",
  "Binary Search",
  "Sliding Window",
  "Greedy",
  "Strings",
] as const;

type SortKey = "topic" | "count" | "proficiency";

function CodingProfilesOverviewInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: summary, isLoading } = usePlatformSummary();

  const initialQuery = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(initialQuery);
  const [sortKey, setSortKey] = useState<SortKey>("count");
  const [sortAsc, setSortAsc] = useState(false);

  const scrollParentRef = useRef<HTMLDivElement>(null);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) {
      params.set("q", value.trim());
    } else {
      params.delete("q");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === "topic");
    }
  };

  const topicCounts = useMemo(
    () => summary?.merged_dsa?.topic_counts ?? {},
    [summary?.merged_dsa?.topic_counts],
  );

  const radarData: TopicRadarDatum[] = useMemo(
    () =>
      BENCHMARK_TOPICS.map((topic) => {
        const solved = topicCounts[topic] ?? 0;
        return {
          topic,
          user: Math.min(100, Math.round((solved / 25) * 100)),
          benchmark: 75,
        };
      }),
    [topicCounts],
  );

  const topicRows = useMemo(() => {
    const entries = Object.entries(topicCounts).map(([topic, count]) => ({
      topic,
      count,
      proficiency: Math.min(100, Math.round((count / 25) * 100)),
    }));
    const query = search.trim().toLowerCase();
    return entries
      .filter((row) => !query || row.topic.toLowerCase().includes(query))
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortKey === "topic") return a.topic.localeCompare(b.topic) * dir;
        return (a[sortKey] - b[sortKey]) * dir;
      });
  }, [topicCounts, search, sortKey, sortAsc]);

  const rowVirtualizer = useVirtualizer({
    count: topicRows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 40,
    overscan: 8,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Total Problems Solved</p>
          <p className="mt-1 text-2xl font-bold">
            <RollingNumber value={summary?.merged_dsa?.total_solved ?? 0} />
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Medium + Hard</p>
          <p className="mt-1 text-2xl font-bold text-[var(--primary)]">
            <RollingNumber
              value={
                (summary?.merged_dsa?.medium_solved ?? 0) +
                (summary?.merged_dsa?.hard_solved ?? 0)
              }
            />
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">Best Contest Rating</p>
          <p className="mt-1 text-2xl font-bold">
            {summary?.merged_dsa?.contest_rating ? (
              <RollingNumber value={Math.round(summary.merged_dsa.contest_rating)} />
            ) : (
              <span className="font-mono-num">—</span>
            )}
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <p className="text-xs text-[var(--muted-foreground)]">GitHub Commits (30d)</p>
          <p className="mt-1 text-2xl font-bold text-[var(--success)]">
            <RollingNumber value={summary?.github?.recent_commits_30d ?? 0} />
          </p>
        </SpotlightCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your Topic Strength vs. Goal</CardTitle>
            <CardDescription>
              Proficiency across 8 high-frequency interview DSA categories.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TopicRadarChart data={radarData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Problems Solved by Topic</CardTitle>
              <CardDescription>
                Sortable, URL-filtered &amp; virtualized across all synced platforms
              </CardDescription>
            </div>
            <div className="relative w-48">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input
                value={search}
                inputMode="search"
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Filter topics..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent>
            {topicRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <OrbitEmptyIllustration className="h-20 w-20" />
                <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                  No matching topics found. Sync a coding handle or clear your filter.
                </p>
              </div>
            ) : (
              <div
                ref={scrollParentRef}
                className="max-h-72 overflow-y-auto rounded-[var(--radius-inner)] border border-[var(--border)]"
              >
                {/* Sticky Table Header */}
                <div className="sticky top-0 z-10 grid grid-cols-12 items-center border-b border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-[11px] font-semibold text-[var(--muted-foreground)] backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => toggleSort("topic")}
                    className="col-span-6 inline-flex items-center gap-1 text-left hover:text-[var(--foreground)]"
                  >
                    <span>Topic</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSort("count")}
                    className="col-span-3 inline-flex items-center justify-end gap-1 hover:text-[var(--foreground)]"
                  >
                    <span>Solved</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSort("proficiency")}
                    className="col-span-3 inline-flex items-center justify-end gap-1 hover:text-[var(--foreground)]"
                  >
                    <span>Level</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </div>

                {/* Virtualized Rows */}
                <div
                  style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: "relative" }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const row = topicRows[virtualRow.index];
                    if (!row) return null;
                    return (
                      <div
                        key={row.topic}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: `${virtualRow.size}px`,
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                        className="grid grid-cols-12 items-center border-b border-[var(--border)]/60 px-3 text-xs hover:bg-[var(--surface)]/60"
                      >
                        <span className="col-span-6 truncate font-medium">{row.topic}</span>
                        <span className="font-mono-num col-span-3 text-right">{row.count}</span>
                        <div className="col-span-3 flex justify-end">
                          <Badge
                            variant={
                              row.proficiency >= 75
                                ? "success"
                                : row.proficiency >= 40
                                  ? "warning"
                                  : "danger"
                            }
                            className="text-[10px]"
                          >
                            {row.proficiency >= 75
                              ? "Strong"
                              : row.proficiency >= 40
                                ? "Growing"
                                : "Needs Work"}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CodingProfilesOverviewPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CodingProfilesOverviewInner />
    </Suspense>
  );
}
