import type { Metadata } from "next";
import Link from "next/link";
import { Check, CreditCard, ExternalLink, Sparkles } from "lucide-react";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KulhadIcon } from "@/components/ui/kulhad-icon";

export const metadata: Metadata = {
  title: "Services & Pricing (INR) — Place-U",
  description: "Place-U services and prepaid AI Top-Up Pass pricing listed in Indian Rupees (INR).",
};

const FREE_FEATURES = [
  "Sync all 5 coding platforms (LeetCode, Codeforces, CodeChef, HackerRank, GitHub)",
  "32 CS Core topics with autosave revision notes",
  "Aptitude speed & accuracy tracker",
  "SM-2 spaced-repetition daily revision scheduler",
];

const PAID_FEATURES = [
  "Everything included in Free Forever",
  "100 AI credits included per pass",
  "AI Placement Readiness Score + 7-Day Action Plan (10 credits / check)",
  "Mock Interview Answer Grading with feedback (5 credits / grade)",
  "65-Company pgvector Semantic Match (0 credits / auto-synced)",
  "One-time prepaid payment via Cashfree UPI, cards & netbanking — no auto-renewal",
];

const CREDIT_TABLE = [
  { service: "Coding Platform Sync (5 platforms)", plan: "Free / Included", cost: "₹0 (0 credits)" },
  { service: "CS Fundamentals & SM-2 Revisions", plan: "Free / Included", cost: "₹0 (0 credits)" },
  { service: "65-Company Semantic Match", plan: "AI Top-Up Pass", cost: "0 credits" },
  { service: "AI Placement Readiness Evaluation", plan: "AI Top-Up Pass", cost: "10 credits" },
  { service: "AI Mock Interview Answer Grading", plan: "AI Top-Up Pass", cost: "5 credits" },
] as const;

export default function PricingPage() {
  return (
    <PublicPageShell
      badge="Services & INR Pricing"
      title="Simple, Transparent Pricing in INR"
      subtitle="Core placement tracking is free forever. Purchase a single one-time ₹99 AI Top-Up Pass only when you want AI readiness checks and mock interview grading. Zero auto-renewals."
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Free Forever</CardTitle>
              <Badge variant="secondary">Core Plan</Badge>
            </div>
            <CardDescription>Full placement progress tracking at no cost.</CardDescription>
            <div className="flex items-baseline gap-1.5 pt-3">
              <span className="font-mono-num text-3xl font-bold">₹0</span>
              <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                / always free
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between space-y-6">
            <ul className="space-y-2.5 text-xs text-[var(--muted-foreground)]">
              {FREE_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/register">Start for Free</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between border-[var(--primary)] ring-1 ring-[var(--primary)]/35">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">AI Top-Up Pass</CardTitle>
              <Badge>Single Plan</Badge>
            </div>
            <CardDescription>
              One simple prepaid pass for AI evaluations, matching, and mocks.
            </CardDescription>
            <div className="flex items-baseline gap-1.5 pt-3">
              <span className="font-mono-num text-3xl font-bold">₹99</span>
              <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                INR / 30 days
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between space-y-6">
            <ul className="space-y-2.5 text-xs text-[var(--muted-foreground)]">
              {PAID_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Button className="w-full" asChild>
              <Link href="/billing">
                <CreditCard className="h-4 w-4" />
                <span>Purchase ₹99 Pass</span>
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Service &amp; Credit Usage Breakdown</CardTitle>
          <CardDescription>
            All prices are listed in Indian Rupees (INR), inclusive of digital platform access.
            Unused validity days stack on renewal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                <tr>
                  <th className="py-2.5 font-medium">Service</th>
                  <th className="py-2.5 font-medium">Availability</th>
                  <th className="py-2.5 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {CREDIT_TABLE.map((row) => (
                  <tr key={row.service}>
                    <td className="py-3 font-medium text-[var(--foreground)]">{row.service}</td>
                    <td className="py-3 text-[var(--muted-foreground)]">{row.plan}</td>
                    <td className="font-mono-num py-3 text-right text-[var(--foreground)]">
                      {row.cost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
            <KulhadIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">Voluntary Chai Support (Kulhad)</p>
            <p className="text-xs text-[var(--muted-foreground)]">
              Enjoying Place-U? Send a voluntary 0%-commission UPI chai tip on Kulhad to support
              development. (Voluntary tips do not unlock Pro plans.)
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <a href="https://kulhad.co/place-u" target="_blank" rel="noreferrer">
            <KulhadIcon className="h-4 w-4 text-[var(--primary)]" />
            <span>Support on Kulhad</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-60" />
          </a>
        </Button>
      </div>
    </PublicPageShell>
  );
}
