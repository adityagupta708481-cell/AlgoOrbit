"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";

import { useSyncStatus } from "@/api/queries/platforms";
import { OrbitEmptyIllustration } from "@/components/craft/Illustrations";
import { SyncModal } from "@/components/modals/SyncModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function PlatformEmptyState({
  platformName,
  description,
}: {
  platformName: string;
  description: string;
}) {
  const { data: syncStatus } = useSyncStatus();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 text-center">
          <OrbitEmptyIllustration className="h-28 w-28" />
          <h2 className="font-display mt-3 text-lg font-semibold">
            Connect your {platformName} profile
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--muted-foreground)]">
            {description}
          </p>
          <Button className="mt-5" onClick={() => setOpen(true)}>
            <Link2 className="h-4 w-4" />
            <span>Link {platformName} Handle</span>
          </Button>
        </CardContent>
      </Card>

      <SyncModal
        open={open}
        onOpenChange={setOpen}
        connections={syncStatus?.connections ?? []}
      />
    </>
  );
}
