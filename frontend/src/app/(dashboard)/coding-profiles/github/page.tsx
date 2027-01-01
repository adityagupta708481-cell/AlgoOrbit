"use client";

import { AlertCircle, ExternalLink, Star } from "lucide-react";

import { useGitHubDetail } from "@/api/queries/platforms";
import { LanguageDonutChart, type LanguageDatum } from "@/components/charts/PlatformCharts";
import { PlatformEmptyState } from "@/components/platforms/PlatformEmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/utils";

interface GhRepo {
  name?: string;
  html_url?: string;
  description?: string | null;
  language?: string | null;
  stars?: number;
  updated_at?: string | null;
}

export default function GitHubDetailPage() {
  const { data, isLoading } = useGitHubDetail();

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
        platformName="GitHub"
        description="Add your GitHub username to see your public projects, stars, top languages, and recent coding activity."
      />
    );
  }

  const languageData: LanguageDatum[] = Object.entries(data.top_languages ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));

  const repos = (data.top_repos ?? []) as GhRepo[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge variant="secondary" className="font-mono-num">
            @{data.connection.username}
          </Badge>
          <a
            href={`https://github.com/${data.connection.username}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Open on GitHub <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
          Updated {formatRelativeTime(data.connection.last_synced_at)}
        </span>
      </div>

      {data.connection.sync_status === "error" && data.connection.error_message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3.5 text-sm text-[var(--foreground)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
          <div>
            <p className="font-medium">Could not fetch GitHub profile</p>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              {data.connection.error_message}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Public Projects</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.repo_count}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Total Stars</p>
            <p className="font-mono-num mt-1 text-2xl font-bold text-[#F59E0B]">
              {data.total_stars}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Commits (Last 30 Days)</p>
            <p className="font-mono-num mt-1 text-2xl font-bold text-[#10B981]">
              {data.recent_commits_30d}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Last Commit</p>
            <p className="font-mono-num mt-1 text-lg font-semibold">
              {formatRelativeTime(data.last_commit_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Top Languages</CardTitle>
            <CardDescription>Languages used across your public projects</CardDescription>
          </CardHeader>
          <CardContent>
            <LanguageDonutChart data={languageData} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Top &amp; Recent Projects</CardTitle>
            <CardDescription>Your own coding projects on GitHub</CardDescription>
          </CardHeader>
          <CardContent>
            {repos.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                No public projects found yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {repos.map((repo, idx) => (
                  <a
                    key={repo.name ?? idx}
                    href={repo.html_url ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5 transition-colors hover:border-[var(--primary)]/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{repo.name ?? "repo"}</span>
                      <span className="font-mono-num inline-flex items-center gap-1 text-xs text-[#F59E0B]">
                        <Star className="h-3 w-3 fill-current" />
                        {repo.stars ?? 0}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--muted-foreground)]">
                      {repo.description || "No description added yet."}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                      <span>{repo.language || "Mixed"}</span>
                      <span className="font-mono-num">{formatRelativeTime(repo.updated_at)}</span>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
