"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CreditCard, ExternalLink, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";

import type { RechargePlanResponse } from "@/api/types";
import {
  useBillingStatus,
  useCreateOrder,
  useDevRecharge,
  useVerifyPayment,
} from "@/api/queries/billing";
import { RollingNumber, SpotlightCard } from "@/components/craft/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KulhadIcon } from "@/components/ui/kulhad-icon";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePreferences } from "@/hooks/usePreferences";
import { fireConfetti, formatFriendlyTimestamp } from "@/lib/utils";

interface CashfreeCheckoutResult {
  error?: { message?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

interface CashfreeCheckoutOptions {
  paymentSessionId: string;
  redirectTarget?: "_modal" | "_self" | "_blank";
}

interface CashfreeInstance {
  checkout: (options: CashfreeCheckoutOptions) => Promise<CashfreeCheckoutResult>;
}

interface CashfreeWindow extends Window {
  Cashfree?: (config: { mode: "sandbox" | "production" }) => CashfreeInstance;
}

function loadCashfreeScript(): Promise<boolean> {
  return new Promise((resolve) => {
    const win = window as CashfreeWindow;
    if (win.Cashfree) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatInr(amountPaise: number): string {
  return `₹${Math.round(amountPaise / 100)}`;
}

const DEFAULT_PLANS: RechargePlanResponse[] = [
  {
    plan_id: "starter_30d",
    name: "₹99 AI Top-Up Pass",
    description: "One simple top-up for AI readiness checks, company matching, and mocks.",
    amount_paise: 9900,
    currency: "INR",
    duration_days: 30,
    credits_granted: 100,
    badge: "Single Plan",
  },
];

export default function BillingPage() {
  const { data: status, isLoading } = useBillingStatus();
  const createOrderMutation = useCreateOrder();
  const verifyPaymentMutation = useVerifyPayment();
  const devRechargeMutation = useDevRecharge();
  const { playSound } = usePreferences();

  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const verifiedReturnOrderRef = useRef<string | null>(null);

  useEffect(() => {
    if (!status?.cashfree_configured) return;
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get("order_id");
    if (!returnedOrderId || verifiedReturnOrderRef.current === returnedOrderId) return;
    verifiedReturnOrderRef.current = returnedOrderId;
    verifyPaymentMutation.mutate(
      { order_id: returnedOrderId },
      {
        onSuccess: () => {
          playSound("celebrate");
          void fireConfetti("celebration");
        },
        onSettled: () => {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, "", cleanUrl);
        },
      },
    );
  }, [status?.cashfree_configured, verifyPaymentMutation, playSound]);

  const handleRecharge = async (plan: RechargePlanResponse) => {
    setActivePlanId(plan.plan_id);
    try {
      if (status?.cashfree_configured) {
        const order = await createOrderMutation.mutateAsync(plan.plan_id);
        const loaded = await loadCashfreeScript();
        const win = window as CashfreeWindow;
        if (!loaded || !win.Cashfree) {
          toast.error("Could not load Cashfree checkout. Please try again.");
          return;
        }
        const cashfree = win.Cashfree({ mode: order.cashfree_mode });
        const result = await cashfree.checkout({
          paymentSessionId: order.payment_session_id,
          redirectTarget: "_modal",
        });
        if (result?.error) {
          toast.error(result.error.message || "Payment was cancelled or failed.");
          return;
        }
        if (result?.paymentDetails) {
          await verifyPaymentMutation.mutateAsync({ order_id: order.order_id });
          playSound("celebrate");
          void fireConfetti("celebration");
        }
      } else if (status?.dev_sandbox_enabled) {
        await devRechargeMutation.mutateAsync(plan.plan_id);
        playSound("celebrate");
        void fireConfetti("celebration");
      }
    } finally {
      setActivePlanId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <div className="max-w-xl">
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const isActive = status?.is_premium_active ?? false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h1 font-display font-bold">AI Passes &amp; Billing</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            One-time student recharge passes via Cashfree UPI &amp; cards. No auto-renewals.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a
            href={status?.kulhad_url ?? "https://kulhad.co/place-u"}
            target="_blank"
            rel="noreferrer"
          >
            <KulhadIcon className="h-4 w-4 text-[var(--warning)]" />
            <span>Support on Kulhad</span>
            <ExternalLink className="h-3 w-3 opacity-60" />
          </a>
        </Button>
      </div>

      <Card className={isActive ? "border-[var(--success)]/40" : "border-[var(--warning)]/40"}>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            {isActive ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-[var(--success)]" />
            ) : (
              <Lock className="mt-0.5 h-5 w-5 text-[var(--warning)]" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold">
                  {isActive ? "Active AI Recharge Pass" : "Free Core Plan — AI Tools Locked"}
                </h2>
                <Badge variant={isActive ? "success" : "warning"} className="font-mono-num">
                  {isActive ? `${status?.days_remaining ?? 0} days left` : "Not Active"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {isActive && status?.premium_expires_at
                  ? `Active until ${formatFriendlyTimestamp(status.premium_expires_at)}. Renewals stack automatically.`
                  : "Pick a one-time pass below to unlock AI readiness checks, 65-company matching, and mock interviews."}
              </p>
            </div>
          </div>

          <div className="rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-right">
            <p className="text-[11px] text-[var(--muted-foreground)]">AI Credits</p>
            <p className="text-xl font-bold">
              <RollingNumber value={status?.credit_balance ?? 0} />
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="max-w-xl">
        {(status?.plans && status.plans.length > 0 ? status.plans : DEFAULT_PLANS).map((plan) => {
          const busy =
            activePlanId === plan.plan_id &&
            (createOrderMutation.isPending ||
              devRechargeMutation.isPending ||
              verifyPaymentMutation.isPending);
          return (
            <SpotlightCard key={plan.plan_id} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold">{plan.name}</h3>
                  {plan.badge ? <Badge>{plan.badge}</Badge> : null}
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">{plan.description}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-3xl font-bold">
                    {formatInr(plan.amount_paise)}
                  </span>
                  <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                    / {plan.duration_days} days
                  </span>
                </div>

                <ul className="mt-5 space-y-2 text-xs text-[var(--muted-foreground)]">
                  <li className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                    <span className="font-mono-num">{plan.credits_granted} AI Credits included</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    <span>AI Placement Score + 7-Day Action Plan</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    <span>65-Company pgvector Semantic Match</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                    <span>10 credits / AI Check · 5 credits / Mock Grade</span>
                  </li>
                </ul>
              </div>

              <Button
                className="mt-6 w-full"
                loading={busy}
                onClick={() => void handleRecharge(plan)}
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  {status?.cashfree_configured
                    ? `Pay ${formatInr(plan.amount_paise)} via Cashfree`
                    : `Activate ${formatInr(plan.amount_paise)} (Sandbox)`}
                </span>
              </Button>
            </SpotlightCard>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KulhadIcon className="h-4 w-4 text-[var(--warning)]" />
              <span>Support via Kulhad (0% Fee UPI)</span>
            </CardTitle>
            <CardDescription>
              Enjoying Place-U? Send a voluntary 0%-fee UPI chai tip via Kulhad to support
              ongoing development. (Voluntary tips do not unlock Pro plans.)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="secondary" className="w-full" asChild>
              <a
                href={status?.kulhad_url ?? "https://kulhad.co/place-u"}
                target="_blank"
                rel="noreferrer"
              >
                <KulhadIcon className="h-4 w-4 text-[var(--warning)]" />
                <span>Open Kulhad Page</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-60" />
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>Your verified recharges and pass extensions</CardDescription>
          </CardHeader>
          <CardContent>
            {!status || (status.recent_orders ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted-foreground)]">
                No payment orders recorded yet.
              </p>
            ) : (
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="py-2 font-medium">Plan</th>
                      <th className="py-2 font-medium">Provider</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                      <th className="py-2 text-right font-medium">Validity</th>
                      <th className="py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {(status.recent_orders ?? []).map((order) => (
                      <tr key={order.id}>
                        <td className="py-2.5 font-medium">{order.plan_id}</td>
                        <td className="py-2.5 text-[var(--muted-foreground)]">{order.provider}</td>
                        <td className="font-mono-num py-2.5 text-right">
                          {formatInr(order.amount_paise)}
                        </td>
                        <td className="font-mono-num py-2.5 text-right">+{order.duration_days}d</td>
                        <td className="py-2.5 text-right">
                          <Badge
                            variant={order.status === "paid" ? "success" : "secondary"}
                            className="text-[10px]"
                          >
                            {order.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
