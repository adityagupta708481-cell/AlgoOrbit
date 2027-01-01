"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

import { CopyButton } from "@/components/craft/MotionPrimitives";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="bg-aurora flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="glass-surface w-full max-w-md rounded-[var(--radius-outer)] border border-[var(--danger)]/30 p-7">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <p className="font-mono-num mt-4 text-[11px] font-semibold uppercase tracking-widest text-[var(--danger)]">
          Unexpected Runtime Error
        </p>
        <h2 className="font-display mt-1.5 text-xl font-semibold text-[var(--foreground)]">
          Something hit turbulence
        </h2>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          {error.message ||
            "We couldn't finish loading this view. Your data is safe—try refreshing the screen."}
        </p>

        {error.digest ? (
          <div className="mt-4 flex items-center justify-center gap-2">
            <span className="font-mono-num text-[11px] text-[var(--muted-foreground)]">
              Ref: {error.digest}
            </span>
            <CopyButton value={error.digest} label="Copy ID" />
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            <span>Retry View</span>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">
              <Home className="h-4 w-4" />
              <span>Go to Dashboard</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
