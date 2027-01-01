"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type { ConnectPlatformsRequest, SyncTriggerResponse } from "@/api/types";
import { SPRING_SNAPPY } from "@/components/craft/MotionPrimitives";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthActions } from "@/hooks/useAuth";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti } from "@/lib/utils";
import {
  onboardingAcademicSchema,
  onboardingHandlesSchema,
  type OnboardingAcademicValues,
  type OnboardingHandlesValues,
} from "@/lib/validators";

const SYNC_STEPS = [
  "Saving academic profile",
  "Connecting coding handles",
  "Queuing 5-platform background sync",
  "Workspace ready!",
] as const;

export function OnboardingWizard() {
  const router = useRouter();
  const { updateProfileMutation } = useAuthActions();
  const { playSound } = usePreferences();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [syncStage, setSyncStage] = useState<number>(0);
  const [isFinishing, setIsFinishing] = useState(false);

  const academicForm = useForm<OnboardingAcademicValues>({
    resolver: zodResolver(onboardingAcademicSchema),
    mode: "onChange",
    defaultValues: {
      college: "",
      branch: "",
      graduation_year: 2027,
      target_tier: "tier1_product",
    },
  });

  const handlesForm = useForm<OnboardingHandlesValues>({
    resolver: zodResolver(onboardingHandlesSchema),
    mode: "onChange",
    defaultValues: {
      leetcode: "",
      codeforces: "",
      codechef: "",
      hackerrank: "",
      github: "",
    },
  });

  const handleAcademicNext = async (values: OnboardingAcademicValues) => {
    try {
      await updateProfileMutation.mutateAsync({
        college: values.college,
        branch: values.branch,
        graduation_year: values.graduation_year,
        target_tier: values.target_tier,
      });
      playSound("pop");
      setStep(2);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your details.");
    }
  };

  const handleHandlesSubmit = async (values: OnboardingHandlesValues) => {
    setStep(3);
    setIsFinishing(true);
    setSyncStage(0);

    try {
      const payload: ConnectPlatformsRequest = {};
      if (values.leetcode) payload.leetcode = values.leetcode;
      if (values.codeforces) payload.codeforces = values.codeforces;
      if (values.codechef) payload.codechef = values.codechef;
      if (values.hackerrank) payload.hackerrank = values.hackerrank;
      if (values.github) payload.github = values.github;

      const hasAnyHandle = Object.keys(payload).length > 0;
      if (hasAnyHandle) {
        setSyncStage(1);
        await apiRequest("/api/v1/platforms/connect", {
          method: "POST",
          body: payload,
        });
        setSyncStage(2);
        await apiRequest<SyncTriggerResponse>("/api/v1/platforms/sync-all?force=true", {
          method: "POST",
        });
      }

      await updateProfileMutation.mutateAsync({ onboarding_completed: true });
      setSyncStage(3);
      playSound("celebrate");
      void fireConfetti("celebration");
      toast.success("Your placement command center is ready!");
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not finish setup. Please try again.");
      setIsFinishing(false);
    }
  };

  return (
    <Card className="w-full shadow-lg">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="font-display text-lg">Set up your workspace</CardTitle>
          <span className="font-mono-num rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
            Step {step} / 3
          </span>
        </div>
        <CardDescription>
          {step === 1 && "Tell us your college, branch, and target hiring bar."}
          {step === 2 && "Link any coding platforms you use (you can edit these anytime)."}
          {step === 3 && "Launching your initial sync and seeding 32 CS chapters."}
        </CardDescription>
        <Progress value={(step / 3) * 100} className="mt-2 h-1.5" />
      </CardHeader>

      <CardContent>
        <AnimatePresence mode="wait">
          {step === 1 ? (
            <motion.form
              key="step-1"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={SPRING_SNAPPY}
              onSubmit={academicForm.handleSubmit(handleAcademicNext)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label htmlFor="college" className="text-xs font-medium">
                  College / University
                </label>
                <Input
                  id="college"
                  placeholder="e.g. AKTU, NIT Trichy, BITS Pilani"
                  {...academicForm.register("college")}
                />
                {academicForm.formState.errors.college ? (
                  <p className="text-xs text-[var(--danger)]">
                    {academicForm.formState.errors.college.message}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="branch" className="text-xs font-medium">
                    Branch / Major
                  </label>
                  <Input
                    id="branch"
                    placeholder="e.g. B.Tech CSE"
                    {...academicForm.register("branch")}
                  />
                  {academicForm.formState.errors.branch ? (
                    <p className="text-xs text-[var(--danger)]">
                      {academicForm.formState.errors.branch.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="graduation_year" className="text-xs font-medium">
                    Graduation Year
                  </label>
                  <Input
                    id="graduation_year"
                    type="number"
                    inputMode="numeric"
                    {...academicForm.register("graduation_year", { valueAsNumber: true })}
                  />
                  {academicForm.formState.errors.graduation_year ? (
                    <p className="text-xs text-[var(--danger)]">
                      {academicForm.formState.errors.graduation_year.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Target Company Tier</label>
                <Select
                  value={academicForm.watch("target_tier")}
                  onValueChange={(val) =>
                    academicForm.setValue(
                      "target_tier",
                      val as OnboardingAcademicValues["target_tier"],
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose target tier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tier1_product">Tier-1 Product (FAANG / Unicorn)</SelectItem>
                    <SelectItem value="mid_tier">Mid-Tier Product &amp; FinTech</SelectItem>
                    <SelectItem value="services">IT Services &amp; Core Tech</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="submit"
                className="w-full"
                loading={updateProfileMutation.isPending}
              >
                <span>Continue to Coding Profiles</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.form>
          ) : step === 2 ? (
            <motion.form
              key="step-2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={SPRING_SNAPPY}
              onSubmit={handlesForm.handleSubmit(handleHandlesSubmit)}
              className="space-y-3"
              noValidate
            >
              {(
                [
                  ["leetcode", "LeetCode Username", "e.g. tourist_lc"],
                  ["codeforces", "Codeforces Handle", "e.g. tourist"],
                  ["codechef", "CodeChef Username", "e.g. coder_cc"],
                  ["hackerrank", "HackerRank Handle", "e.g. coder_hr"],
                  ["github", "GitHub Username", "e.g. octocat"],
                ] as const
              ).map(([field, label, placeholder]) => (
                <div key={field} className="space-y-1">
                  <label htmlFor={`onb-${field}`} className="text-xs font-medium">
                    {label}
                  </label>
                  <Input
                    id={`onb-${field}`}
                    placeholder={placeholder}
                    {...handlesForm.register(field)}
                  />
                  {handlesForm.formState.errors[field] ? (
                    <p className="text-xs text-[var(--danger)]">
                      {handlesForm.formState.errors[field]?.message}
                    </p>
                  ) : null}
                </div>
              ))}

              <div className="flex items-center justify-between gap-2 pt-3">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </Button>
                <Button type="submit">
                  <Sparkles className="h-4 w-4" />
                  <span>Launch My Dashboard</span>
                </Button>
              </div>
            </motion.form>
          ) : (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={SPRING_SNAPPY}
              className="space-y-3 py-3"
            >
              {SYNC_STEPS.map((label, idx) => {
                const done = idx < syncStage || (!isFinishing && idx <= syncStage);
                const active = idx === syncStage && isFinishing;
                return (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/70 px-3.5 py-2.5 text-xs"
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--primary)]" />
                    ) : (
                      <span className="h-4 w-4 shrink-0 rounded-full border border-[var(--border-strong)]" />
                    )}
                    <span className={done || active ? "font-medium" : "text-[var(--muted-foreground)]"}>
                      {label}
                    </span>
                  </div>
                );
              })}

              {!isFinishing ? (
                <Button className="mt-2 w-full" onClick={() => setStep(2)}>
                  Retry Setup
                </Button>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
