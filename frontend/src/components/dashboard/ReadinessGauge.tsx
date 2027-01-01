"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { RollingNumber } from "@/components/craft/MotionPrimitives";
import { Badge } from "@/components/ui/badge";

interface ReadinessGaugeProps {
  score: number | null | undefined;
  previousScore?: number | null;
  size?: number;
}

export function ReadinessGauge({
  score,
  previousScore = null,
  size = 188,
}: ReadinessGaugeProps) {
  const safeScore = typeof score === "number" && Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.78;
  const arcLength = circumference * arcFraction;
  const progressLength = arcLength * (safeScore / 100);

  const delta =
    typeof score === "number" && typeof previousScore === "number"
      ? Math.round((score - previousScore) * 10) / 10
      : null;

  const bandLabel =
    score == null
      ? "Not evaluated"
      : safeScore >= 80
        ? "Interview Ready"
        : safeScore >= 60
          ? "Strong Momentum"
          : safeScore >= 40
            ? "Building Core"
            : "Early Stage";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="rotate-[129.6deg] overflow-visible"
          aria-label={`Placement readiness score ${Math.round(safeScore)} out of 100`}
        >
          <defs>
            <linearGradient id="ao-gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--success)" />
            </linearGradient>
          </defs>

          {/* Background Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />

          {/* Animated Progress Arc */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#ao-gauge-grad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${circumference}` }}
            animate={{ strokeDasharray: `${progressLength} ${circumference}` }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{ filter: "drop-shadow(0 0 10px var(--primary-glow))" }}
          />
        </svg>

        {/* Centered Metric */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-[var(--muted-foreground)]">
            Readiness
          </span>
          <div className="mt-0.5 flex items-baseline gap-0.5">
            {score == null ? (
              <span className="font-mono-num text-4xl font-bold text-[var(--muted-foreground)]">
                —
              </span>
            ) : (
              <RollingNumber
                value={Math.round(safeScore)}
                className="text-4xl font-bold text-[var(--foreground)]"
              />
            )}
            <span className="font-mono-num text-xs text-[var(--muted-foreground)]">/100</span>
          </div>
          <span className="mt-1 text-[11px] font-medium text-[var(--primary)]">{bandLabel}</span>
        </div>
      </div>

      {delta !== null ? (
        <Badge
          variant={delta >= 0 ? "success" : "danger"}
          className="font-mono-num -mt-2 text-[11px]"
        >
          {delta >= 0 ? (
            <ArrowUpRight className="h-3 w-3" />
          ) : (
            <ArrowDownRight className="h-3 w-3" />
          )}
          <span>
            {delta >= 0 ? "+" : ""}
            {delta} pts vs last check
          </span>
        </Badge>
      ) : null}
    </div>
  );
}
