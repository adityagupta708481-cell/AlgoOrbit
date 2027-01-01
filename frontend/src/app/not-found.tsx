import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { Orbit404Illustration } from "@/components/craft/Illustrations";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="bg-aurora flex min-h-screen flex-col items-center justify-center px-4 py-16 text-center">
      <div className="glass-surface w-full max-w-md rounded-[var(--radius-outer)] border border-[var(--border)] p-8">
        <div className="flex justify-center">
          <Orbit404Illustration />
        </div>
        <p className="font-mono-num mt-2 text-xs font-semibold uppercase tracking-widest text-[var(--primary)]">
          Signal Lost · 404
        </p>
        <h1 className="font-display mt-2 text-2xl font-semibold text-[var(--foreground)]">
          This route drifted out of orbit
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          The page you&apos;re looking for doesn&apos;t exist or moved to a new path. Jump back to
          your placement workspace below.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button asChild>
            <Link href="/dashboard">
              <Compass className="h-4 w-4" />
              <span>Open Dashboard</span>
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Home</span>
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
