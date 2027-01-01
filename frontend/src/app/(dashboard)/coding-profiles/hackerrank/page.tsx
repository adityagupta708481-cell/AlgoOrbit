"use client";

import { AlertCircle, Award, CheckCircle2, ExternalLink, GraduationCap, MapPin, Star } from "lucide-react";

import { useHackerRankDetail } from "@/api/queries/platforms";
import { DifficultyBarChart, type BarDatum } from "@/components/charts/PlatformCharts";
import { PlatformEmptyState } from "@/components/platforms/PlatformEmptyState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/utils";

interface HrProfile {
  name?: string | null;
  country?: string | null;
  school?: string | null;
  level?: number | null;
  followers_count?: number | null;
}

interface HrBadge {
  name?: string;
  stars?: number;
  total_stars?: number;
  current_points?: number;
  solved?: number;
  total_challenges?: number;
  rank?: number | null;
}

interface HrCertificate {
  name?: string;
  verified?: boolean;
  issued_at?: string | null;
  url?: string | null;
}

interface HrTrackScore {
  name?: string;
  score?: number;
  contest_score?: number | null;
  rank?: number | null;
}

interface HrRecentChallenge {
  name?: string;
  url?: string | null;
  created_at?: string | null;
}

export default function HackerRankDetailPage() {
  const { data, isLoading } = useHackerRankDetail();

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
        platformName="HackerRank"
        description="Add your HackerRank username to see your skill badges, verified certificates, practice scores, and recent solved challenges."
      />
    );
  }

  const profile = (data.profile ?? {}) as HrProfile;
  const badges = (data.badges ?? []) as HrBadge[];
  const certificates = (data.certificates ?? []) as HrCertificate[];
  const trackScores = ((data.track_scores ?? []) as HrTrackScore[]).filter((t) => Boolean(t.name));
  const recentChallenges = (data.recent_challenges ?? []) as HrRecentChallenge[];
  const totalSubmissions = data.total_submissions ?? 0;
  const activeDays = data.active_days ?? 0;

  const trackBars: BarDatum[] = [...trackScores]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 8)
    .map((t) => ({
      label: (t.name ?? "").slice(0, 14),
      value: Math.round(t.score ?? 0),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="success" className="font-mono-num">
            @{data.connection.username}
          </Badge>
          {profile.name ? (
            <span className="text-sm font-medium text-[var(--foreground)]">{profile.name}</span>
          ) : null}
          {profile.level ? (
            <Badge variant="secondary" className="font-mono-num text-[11px]">
              Level {profile.level}
            </Badge>
          ) : null}
          <a
            href={`https://www.hackerrank.com/profile/${data.connection.username}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            Open on HackerRank <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
          Updated {formatRelativeTime(data.connection.last_synced_at)}
        </span>
      </div>

      {profile.school || profile.country || (profile.followers_count ?? 0) > 0 ? (
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
          {profile.school ? (
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5" />
              {profile.school}
            </span>
          ) : null}
          {profile.country ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {profile.country}
            </span>
          ) : null}
          {(profile.followers_count ?? 0) > 0 ? (
            <span className="font-mono-num">
              {(profile.followers_count ?? 0).toLocaleString()} followers
            </span>
          ) : null}
        </div>
      ) : null}

      {data.connection.sync_status === "error" && data.connection.error_message ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3.5 text-sm text-[var(--foreground)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
          <div>
            <p className="font-medium">Could not fetch HackerRank profile</p>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              {data.connection.error_message}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Skill Badges</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.total_badges}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Verified Certificates</p>
            <p className="font-mono-num mt-1 text-2xl font-bold text-[#10B981]">
              {data.total_certificates}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Challenges Solved</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">{data.total_solved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Total Submissions</p>
            <p className="font-mono-num mt-1 text-2xl font-bold">
              {totalSubmissions.toLocaleString()}
            </p>
            {activeDays > 0 ? (
              <p className="font-mono-num mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                {activeDays} active days
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Skill Badges</CardTitle>
          <CardDescription>Star ratings, ranks, and completed challenges in each skill</CardDescription>
        </CardHeader>
        <CardContent>
          {badges.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
              No skill badges found yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {badges.map((badge, idx) => {
                const maxStars = Math.max(5, badge.total_stars ?? 5);
                const stars = Math.max(0, Math.min(maxStars, badge.stars ?? 0));
                const totalChallenges = Math.max(1, badge.total_challenges ?? 1);
                const pct = Math.min(100, Math.round(((badge.solved ?? 0) / totalChallenges) * 100));
                return (
                  <div
                    key={`${badge.name ?? idx}`}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{badge.name ?? "Skill"}</span>
                      <div className="flex items-center gap-0.5 text-[#F59E0B]">
                        {Array.from({ length: stars }).map((_, s) => (
                          <Star key={s} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <p className="font-mono-num mt-2 text-xs text-[var(--muted-foreground)]">
                      {badge.solved ?? 0} / {badge.total_challenges ?? 0} challenges ·{" "}
                      {Math.round(badge.current_points ?? 0)} pts
                      {badge.rank ? ` · Rank #${badge.rank.toLocaleString()}` : ""}
                    </p>
                    <Progress value={pct} className="mt-2 h-1.5" />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Verified Certificates</CardTitle>
            <CardDescription>Skills and role certificates you earned</CardDescription>
          </CardHeader>
          <CardContent>
            {certificates.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted-foreground)]">
                No verified certificates found on your public profile.
              </p>
            ) : (
              <div className="space-y-2.5">
                {certificates.map((cert, idx) => (
                  <div
                    key={`${cert.name ?? idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Award className="h-4 w-4 shrink-0 text-[#10B981]" />
                        {cert.url ? (
                          <a
                            href={cert.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 truncate hover:underline"
                          >
                            <span className="truncate">{cert.name ?? "Verified Certificate"}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[var(--muted-foreground)]" />
                          </a>
                        ) : (
                          <span className="truncate">{cert.name ?? "Verified Certificate"}</span>
                        )}
                      </div>
                      {cert.issued_at ? (
                        <p className="font-mono-num mt-0.5 pl-6 text-[11px] text-[var(--muted-foreground)]">
                          Issued {new Date(cert.issued_at).toLocaleDateString()}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant="success" className="shrink-0 text-[10px]">
                      Verified
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Practice Scores</CardTitle>
            <CardDescription>Your top scores across active HackerRank tracks</CardDescription>
          </CardHeader>
          <CardContent>
            <DifficultyBarChart data={trackBars} color="#10B981" />
          </CardContent>
        </Card>
      </div>

      {recentChallenges.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent Solved Challenges</CardTitle>
            <CardDescription>Latest problems completed on HackerRank</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-[var(--border)]">
              {recentChallenges.slice(0, 10).map((ch, idx) => (
                <div
                  key={`${ch.name ?? idx}-${idx}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                    {ch.url ? (
                      <a
                        href={ch.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 truncate font-medium hover:underline"
                      >
                        <span className="truncate">{ch.name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[var(--muted-foreground)]" />
                      </a>
                    ) : (
                      <span className="truncate font-medium">{ch.name}</span>
                    )}
                  </div>
                  {ch.created_at ? (
                    <span className="font-mono-num shrink-0 text-xs text-[var(--muted-foreground)]">
                      {formatRelativeTime(ch.created_at)}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
