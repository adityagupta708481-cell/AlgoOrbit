import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock, CreditCard, ExternalLink, Mail, MapPin, Sparkles } from "lucide-react";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KulhadIcon } from "@/components/ui/kulhad-icon";

export const metadata: Metadata = {
  title: "Policies, Contact & INR Pricing — Place-U",
  description:
    "Contact Us, Services & Plans in INR, Terms and Conditions, and Refunds & Cancellations for Place-U.",
};

const QUICK_NAV = [
  { href: "#contact", label: "Contact Us" },
  { href: "#pricing", label: "Plans & INR Pricing" },
  { href: "#terms", label: "Terms & Conditions" },
  { href: "#refunds", label: "Refunds & Cancellations" },
] as const;

const CREDIT_TABLE = [
  { service: "Coding Platform Sync (5 platforms)", plan: "Free / Included", cost: "₹0 (0 credits)" },
  { service: "CS Fundamentals & SM-2 Revisions", plan: "Free / Included", cost: "₹0 (0 credits)" },
  { service: "65-Company Semantic Match", plan: "AI Top-Up Pass", cost: "0 credits" },
  { service: "AI Placement Readiness Evaluation", plan: "AI Top-Up Pass", cost: "10 credits" },
  { service: "AI Mock Interview Answer Grading", plan: "AI Top-Up Pass", cost: "5 credits" },
] as const;

const TERMS_SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    body: "By registering an account, accessing Place-U, or purchasing any prepaid digital pass, you agree to these Terms and Conditions and our Refunds & Cancellations Policy.",
  },
  {
    title: "2. Services Provided",
    body: "Place-U is a web-based college placement preparation platform offering coding profile syncing (LeetCode, Codeforces, CodeChef, HackerRank, and GitHub), CS fundamentals and aptitude tracking, spaced-repetition revisions, AI placement readiness checks, company matching, and mock interview grading.",
  },
  {
    title: "3. Accounts & Acceptable Use",
    body: "You are responsible for safeguarding your account credentials and all activity under your account. Abuse of APIs, scraping, unauthorized access attempts, or service disruption is prohibited.",
  },
  {
    title: "4. Pricing, Payments & AI Credits",
    body: "Core tracking is free forever. Paid AI access is offered as a single one-time prepaid pass listed in Indian Rupees (INR): ₹99 for 30 days including 100 AI credits. Payments are processed via Cashfree (UPI, cards, and netbanking) with no auto-renewals. AI evaluations consume 10 credits per check and mock interview grading consumes 5 credits per attempt.",
  },
  {
    title: "5. Digital Delivery",
    body: "All services are delivered digitally and instantaneously inside your Place-U dashboard upon verified payment. No physical goods are shipped.",
  },
  {
    title: "6. Limitation of Liability & Governing Law",
    body: "AI readiness scores and mock interview feedback are provided for educational guidance only and do not guarantee job offers. These Terms are governed by the laws of India, with jurisdiction in Lucknow, Uttar Pradesh.",
  },
] as const;

const REFUND_SECTIONS = [
  {
    title: "1. Cancellations (No Auto-Renewal)",
    body: "Place-U does not use recurring subscriptions or auto-debit mandates. Our ₹99 AI Top-Up Pass is strictly a one-time prepaid purchase valid for 30 days — no cancellation action is required.",
  },
  {
    title: "2. Duplicate or Failed Payments",
    body: "If your UPI account, card, or bank account was debited twice or debited without your pass and 100 credits being activated, we will either activate the pass immediately or refund the extra/failed charge in full.",
  },
  {
    title: "3. Unused Pass Refund Eligibility",
    body: "Refund requests for a successfully activated ₹99 AI Top-Up Pass are eligible within 7 calendar days of purchase provided zero (0) AI credits from that pass have been consumed. Partially used passes are non-refundable.",
  },
  {
    title: "4. Refund Timeline & How to Request",
    body: "Approved refunds are returned to the original payment method via Cashfree within 5–7 business days. Email billing@place-u.in with your registered email, Cashfree Order ID (or UPI UTR), payment date, and reason.",
  },
] as const;

export default function PoliciesPage() {
  return (
    <PublicPageShell
      badge="Legal, Support & Pricing"
      title="Policies, Contact & INR Pricing"
      subtitle="Everything you need in one place: Contact Us details, Services & Plans priced in INR, Terms and Conditions, and Refunds & Cancellations."
    >
      {/* Quick Jump Nav */}
      <div className="mb-10 flex flex-wrap gap-2">
        {QUICK_NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)]/60 hover:text-[var(--foreground)]"
          >
            {item.label}
          </a>
        ))}
      </div>

      <div className="space-y-12">
        {/* 1. CONTACT US */}
        <section id="contact" className="scroll-mt-24 space-y-4">
          <div className="flex items-center gap-2">
            <Badge>01</Badge>
            <h2 className="font-display text-xl font-bold">Contact Us</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mail className="h-4 w-4 text-[var(--primary)]" />
                  <span>Support &amp; Billing Emails</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                    General &amp; Technical Support
                  </p>
                  <a
                    href="mailto:support@place-u.in"
                    className="font-mono-num mt-1 block font-medium text-[var(--primary)] hover:underline"
                  >
                    support@place-u.in
                  </a>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                    Billing, Payments &amp; Refunds
                  </p>
                  <a
                    href="mailto:billing@place-u.in"
                    className="font-mono-num mt-1 block font-medium text-[var(--primary)] hover:underline"
                  >
                    billing@place-u.in
                  </a>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-4 w-4 text-[var(--primary)]" />
                  <span>Business Details</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-[var(--muted-foreground)]">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider">Legal Business Name</p>
                  <p className="mt-1 font-medium text-[var(--foreground)]">Aditya</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider">Operating Name &amp; Address</p>
                  <p className="mt-1 font-medium text-[var(--foreground)]">Place-U</p>
                  <p className="text-[var(--foreground)]">Lucknow, Uttar Pradesh, India</p>
                </div>
                <div className="flex items-start gap-2.5 text-xs">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                  <span>
                    Monday – Saturday, 10:00 AM – 6:00 PM IST. Response time: 24–48 business hours.
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 2. SERVICES & PRICING IN INR */}
        <section id="pricing" className="scroll-mt-24 space-y-4">
          <div className="flex items-center gap-2">
            <Badge>02</Badge>
            <h2 className="font-display text-xl font-bold">Services &amp; Plans (Pricing in INR)</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Free Forever</CardTitle>
                  <Badge variant="secondary">Core Plan</Badge>
                </div>
                <div className="flex items-baseline gap-1.5 pt-2">
                  <span className="font-mono-num text-3xl font-bold">₹0</span>
                  <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                    INR / always free
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-xs text-[var(--muted-foreground)]">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                    <span>Sync all 5 coding platforms (LeetCode, Codeforces, CodeChef, HackerRank, GitHub)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                    <span>32 CS Core topics, aptitude tracker &amp; SM-2 daily revisions</span>
                  </li>
                </ul>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/register">Start for Free</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between border-[var(--primary)] ring-1 ring-[var(--primary)]/35">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">AI Top-Up Pass</CardTitle>
                  <Badge>Single Plan</Badge>
                </div>
                <div className="flex items-baseline gap-1.5 pt-2">
                  <span className="font-mono-num text-3xl font-bold">₹99</span>
                  <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                    INR / 30 days
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-xs text-[var(--muted-foreground)]">
                  <li className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                    <span>100 AI credits included · One-time payment via Cashfree UPI/Cards</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                    <span>10 credits / AI Check · 5 credits / Mock Grade · No auto-renewal</span>
                  </li>
                </ul>
                <Button className="w-full" asChild>
                  <Link href="/billing">
                    <CreditCard className="h-4 w-4" />
                    <span>Get ₹99 Pass</span>
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Service &amp; Credit Cost Table</CardTitle>
              <CardDescription>All prices listed in Indian Rupees (INR).</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                    <tr>
                      <th className="py-2 font-medium">Service</th>
                      <th className="py-2 font-medium">Availability</th>
                      <th className="py-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {CREDIT_TABLE.map((row) => (
                      <tr key={row.service}>
                        <td className="py-2.5 font-medium text-[var(--foreground)]">{row.service}</td>
                        <td className="py-2.5 text-[var(--muted-foreground)]">{row.plan}</td>
                        <td className="font-mono-num py-2.5 text-right">{row.cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-4">
            <div className="flex items-center gap-3">
              <KulhadIcon className="h-5 w-5 text-[var(--warning)]" />
              <p className="text-xs text-[var(--muted-foreground)]">
                Optional 0%-commission voluntary UPI chai tips are also welcome on{" "}
                <strong className="text-[var(--foreground)]">Kulhad</strong> (support tips only; does not unlock Pro plans).
              </p>
            </div>
            <Button variant="secondary" size="sm" asChild>
              <a href="https://kulhad.co/place-u" target="_blank" rel="noreferrer">
                <span>Support on Kulhad</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-60" />
              </a>
            </Button>
          </div>
        </section>

        {/* 3. TERMS AND CONDITIONS */}
        <section id="terms" className="scroll-mt-24 space-y-4">
          <div className="flex items-center gap-2">
            <Badge>03</Badge>
            <h2 className="font-display text-xl font-bold">Terms and Conditions</h2>
          </div>

          <Card>
            <CardContent className="divide-y divide-[var(--border)] p-6">
              {TERMS_SECTIONS.map((sec) => (
                <div key={sec.title} className="py-4 first:pt-0 last:pb-0">
                  <h3 className="font-display text-sm font-semibold">{sec.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {sec.body}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        {/* 4. REFUNDS AND CANCELLATIONS */}
        <section id="refunds" className="scroll-mt-24 space-y-4">
          <div className="flex items-center gap-2">
            <Badge>04</Badge>
            <h2 className="font-display text-xl font-bold">Refunds and Cancellations</h2>
          </div>

          <Card>
            <CardContent className="divide-y divide-[var(--border)] p-6">
              {REFUND_SECTIONS.map((sec) => (
                <div key={sec.title} className="py-4 first:pt-0 last:pb-0">
                  <h3 className="font-display text-sm font-semibold">{sec.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                    {sec.body}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </div>
    </PublicPageShell>
  );
}
