import type { Metadata } from "next";
import Link from "next/link";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Refunds and Cancellations — Place-U",
  description: "Refund and cancellation policy for Place-U one-time prepaid AI Top-Up Passes.",
};

const SECTIONS = [
  {
    title: "1. Cancellations (No Auto-Renewal)",
    body: "Place-U does not use recurring subscriptions or auto-debit mandates. Our ₹99 AI Top-Up Pass is strictly a one-time prepaid purchase valid for 30 days. When your pass expires or credits are used, you are never charged automatically — so no cancellation action is required.",
  },
  {
    title: "2. Duplicate or Failed Payments",
    body: "If your UPI account, card, or bank account was debited twice for the same order, or debited without your AI Top-Up Pass and 100 credits being activated, we will either activate the pass immediately or issue a full refund of the extra/failed charge.",
  },
  {
    title: "3. Eligibility for Voluntary Refunds",
    body: "Refund requests for a successfully activated ₹99 AI Top-Up Pass are eligible within 7 calendar days of purchase provided that zero (0) AI credits from that pass have been consumed. Once AI credits are used for AI Placement Readiness Checks or Mock Interview Grading, the pass is considered consumed and is non-refundable.",
  },
  {
    title: "4. Refund Timeline & Method",
    body: "Approved refunds are processed back to the original payment source (UPI, credit/debit card, or netbanking account) via Cashfree Payments. Refunds typically reflect in your account within 5 to 7 business days, depending on your bank or UPI provider.",
  },
  {
    title: "5. Kulhad Voluntary Tips",
    body: "Voluntary chai tips sent via Kulhad (kulhad.co) are optional contributions to support development, do not unlock Pro plans or AI credits, and are non-refundable.",
  },
  {
    title: "6. How to Request a Refund",
    body: "Send an email to billing@place-u.in with your registered Place-U email address, Cashfree Order ID (or UPI UTR reference), payment date, and reason for the request. Our team responds within 24–48 business hours.",
  },
] as const;

export default function RefundsPage() {
  return (
    <PublicPageShell
      badge="Billing Policy · Last updated December 2026"
      title="Refunds and Cancellations"
      subtitle="Transparent refund and cancellation rules for Place-U one-time prepaid passes paid in INR."
    >
      <Card>
        <CardContent className="divide-y divide-[var(--border)] p-6 sm:p-8">
          {SECTIONS.map((sec) => (
            <section key={sec.title} className="py-5 first:pt-0 last:pb-0">
              <h2 className="font-display text-base font-semibold text-[var(--foreground)]">
                {sec.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                {sec.body}
              </p>
            </section>
          ))}

          <section className="pt-5 text-xs text-[var(--muted-foreground)]">
            Need assistance with a payment? Email{" "}
            <a href="mailto:billing@place-u.in" className="text-[var(--primary)] hover:underline">
              billing@place-u.in
            </a>{" "}
            or visit{" "}
            <Link href="/contact" className="text-[var(--primary)] hover:underline">
              Contact Us
            </Link>
            .
          </section>
        </CardContent>
      </Card>
    </PublicPageShell>
  );
}
