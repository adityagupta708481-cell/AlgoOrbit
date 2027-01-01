"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuthActions } from "@/hooks/useAuth";
import { registerSchema, type RegisterFormValues } from "@/lib/validators";

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "bg-[var(--muted)]" };
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s += 1;
  if (/\d/.test(pw)) s += 1;
  if (/[^A-Za-z0-9]/.test(pw)) s += 1;
  if (s <= 1) return { score: 25, label: "Weak", color: "bg-[var(--danger)]" };
  if (s === 2) return { score: 50, label: "Fair", color: "bg-[var(--warning)]" };
  if (s === 3) return { score: 75, label: "Good", color: "bg-[var(--primary)]" };
  return { score: 100, label: "Strong", color: "bg-[var(--success)]" };
}

export default function RegisterPage() {
  const { registerMutation } = useAuthActions();
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [policyError, setPolicyError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onChange",
    defaultValues: { full_name: "", email: "", password: "" },
  });

  const passwordValue = watch("password");
  const strength = getPasswordStrength(passwordValue);

  const onSubmit = (values: RegisterFormValues) => {
    if (!acceptedPolicies) {
      setPolicyError(
        "Please confirm that you agree to the Terms & Conditions, Refunds Policy, and INR Pricing.",
      );
      return;
    }
    setPolicyError(null);
    registerMutation.mutate(values);
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="font-display text-xl">Create your account</CardTitle>
        <CardDescription>
          Connect your coding profiles and unlock your personal placement workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="full_name" className="text-xs font-medium">
              Full Name
            </label>
            <Input
              id="full_name"
              type="text"
              autoComplete="name"
              placeholder="Aarav Verma"
              aria-invalid={Boolean(errors.full_name)}
              {...register("full_name")}
            />
            {errors.full_name ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {errors.full_name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-medium">
              Email Address
            </label>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="aarav@college.edu"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-medium">
                Password
              </label>
              {strength.label ? (
                <span className="font-mono-num text-[11px] text-[var(--muted-foreground)]">
                  Strength: {strength.label}
                </span>
              ) : null}
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="pr-10"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {passwordValue ? (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--muted)]">
                <div
                  style={{ width: `${strength.score}%` }}
                  className={`h-full transition-all duration-300 ${strength.color}`}
                />
              </div>
            ) : null}
            {errors.password ? (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          {/* Policy Confirmation before Proceeding */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/70 p-3.5">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
              <input
                type="checkbox"
                checked={acceptedPolicies}
                onChange={(e) => {
                  setAcceptedPolicies(e.target.checked);
                  if (e.target.checked) setPolicyError(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[var(--primary)]"
              />
              <span>
                I have reviewed and agree to Place-U&apos;s{" "}
                <Link
                  href="/policies#terms"
                  target="_blank"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Terms &amp; Conditions
                </Link>
                ,{" "}
                <Link
                  href="/policies#refunds"
                  target="_blank"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Refunds &amp; Cancellations
                </Link>
                ,{" "}
                <Link
                  href="/policies#pricing"
                  target="_blank"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  INR Pricing
                </Link>
                , and{" "}
                <Link
                  href="/policies#contact"
                  target="_blank"
                  className="font-medium text-[var(--primary)] hover:underline"
                >
                  Contact Info
                </Link>
                .
              </span>
            </label>
            {policyError ? (
              <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
                {policyError}
              </p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" loading={registerMutation.isPending}>
            <CheckCircle2 className="h-4 w-4" />
            <span>Confirm &amp; Proceed</span>
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-[var(--border)] pt-4 text-xs text-[var(--muted-foreground)]">
        Already have an account?{" "}
        <Link href="/login" className="ml-1 font-semibold text-[var(--primary)] hover:underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
