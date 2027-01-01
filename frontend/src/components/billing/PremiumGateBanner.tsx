"use client";

import Link from "next/link";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui/button";

interface PremiumGateBannerProps {
  featureName: string;
  expiredAt?: string | null;
}

export function PremiumGateBanner({ featureName, expiredAt }: PremiumGateBannerProps) {
  const expiredLabel = expiredAt
    ? `Your last pass ended on ${new Date(expiredAt).toLocaleDateString()}.`
    : "You need an active Recharge Pass to use this feature.";

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-3.5">
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
        <div>
          <p className="text-sm font-semibold text-[#F59E0B]">
            {featureName} — Recharge Needed
          </p>
          <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
            {expiredLabel} Recharge your pass to unlock AI Placement Scores, 65-Company Matching,
            and Mock Interview feedback.
          </p>
        </div>
      </div>

      <Button size="sm" asChild>
        <Link href="/billing">View Recharge Plans →</Link>
      </Button>
    </div>
  );
}
