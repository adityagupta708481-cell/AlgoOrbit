"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import type { MessageResponse } from "@/api/types";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest<MessageResponse>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: { email: cleaned },
      });
      setSent(true);
      toast.success("If an account exists, a reset link has been sent.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to request password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="font-display text-xl">Reset password</CardTitle>
        <CardDescription>
          Enter your account email and we&apos;ll send you a one-time link to set a new password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sent ? (
          <div className="flex items-start gap-3 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 p-4 text-xs">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <div className="space-y-1">
              <p className="font-medium text-[var(--foreground)]">Check your inbox</p>
              <p className="text-[var(--muted-foreground)]">
                If an account exists for <span className="font-medium">{email.trim()}</span>, a
                reset link valid for 30 minutes is on its way.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="reset-email" className="text-xs font-medium">
                Email
              </label>
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="you@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Sending reset link..." : "Send reset link"}
            </Button>
          </form>
        )}
      </CardContent>
      <CardFooter className="justify-center border-t border-[var(--border)] pt-4 text-xs text-[var(--muted-foreground)]">
        Remember your password?{" "}
        <Link href="/login" className="ml-1 font-medium text-[var(--primary)] hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
