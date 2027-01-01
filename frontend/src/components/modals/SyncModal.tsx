"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RefreshCw } from "lucide-react";

import type { ConnectPlatformsRequest, PlatformConnectionResponse } from "@/api/types";
import {
  useConnectPlatforms,
  useSyncAllPlatforms,
} from "@/api/queries/platforms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  onboardingHandlesSchema,
  type OnboardingHandlesValues,
} from "@/lib/validators";

interface SyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connections: PlatformConnectionResponse[];
}

export function SyncModal({ open, onOpenChange, connections }: SyncModalProps) {
  const connectMutation = useConnectPlatforms();
  const syncMutation = useSyncAllPlatforms();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OnboardingHandlesValues>({
    resolver: zodResolver(onboardingHandlesSchema),
    defaultValues: {
      leetcode: "",
      codeforces: "",
      codechef: "",
      hackerrank: "",
      github: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    const byPlatform = new Map(connections.map((c) => [c.platform, c.username]));
    reset({
      leetcode: byPlatform.get("leetcode") ?? "",
      codeforces: byPlatform.get("codeforces") ?? "",
      codechef: byPlatform.get("codechef") ?? "",
      hackerrank: byPlatform.get("hackerrank") ?? "",
      github: byPlatform.get("github") ?? "",
    });
  }, [open, connections, reset]);

  const onSubmit = async (values: OnboardingHandlesValues) => {
    const payload: ConnectPlatformsRequest = {};
    if (values.leetcode) payload.leetcode = values.leetcode;
    if (values.codeforces) payload.codeforces = values.codeforces;
    if (values.codechef) payload.codechef = values.codechef;
    if (values.hackerrank) payload.hackerrank = values.hackerrank;
    if (values.github) payload.github = values.github;

    if (Object.keys(payload).length === 0) {
      return;
    }

    await connectMutation.mutateAsync(payload);
    syncMutation.mutate(false);
    onOpenChange(false);
  };

  const isBusy = connectMutation.isPending || syncMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your Coding Usernames</DialogTitle>
          <DialogDescription>
            Add or update your usernames below to fetch your latest coding stats.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3" noValidate>
          {(
            [
              ["leetcode", "LeetCode", "e.g. tourist_lc"],
              ["codeforces", "Codeforces", "e.g. tourist"],
              ["codechef", "CodeChef", "e.g. gennady.korotkevich"],
              ["hackerrank", "HackerRank", "e.g. coder_hr"],
              ["github", "GitHub", "e.g. octocat"],
            ] as const
          ).map(([field, label, placeholder]) => (
            <div key={field} className="space-y-1">
              <label htmlFor={`sync-${field}`} className="text-xs font-medium">
                {label}
              </label>
              <Input id={`sync-${field}`} placeholder={placeholder} {...register(field)} />
              {errors[field] ? (
                <p className="text-xs text-[#F43F5E]">{errors[field]?.message}</p>
              ) : null}
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy}>
              <RefreshCw className={isBusy ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              <span>Save &amp; Update</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
