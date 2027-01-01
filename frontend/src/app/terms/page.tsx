import type { Metadata } from "next";
import Link from "next/link";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms and Conditions — Place-U",
  description: "Terms and conditions governing use of the Place-U platform and prepaid AI passes.",
};

const SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    body: "Place-U is owned and operated by Aditya (Legal Business Name: Aditya). By creating an account, browsing, or purchasing any digital pass on Place-U, you agree to be bound by these Terms and Conditions and our Refunds & Cancellations Policy. If you do not agree, please discontinue use of the platform.",
  },
  {
    title: "2. Services Provided",
    body: "Place-U is a web-based college placement preparation platform offering coding profile syncing (LeetCode, Codeforces, CodeChef, HackerRank, and GitHub), CS fundamentals and aptitude tracking, spaced-repetition revision scheduling, AI placement readiness evaluations, company matching, and mock interview grading.",
  },
  {
    title: "3. Accounts & Acceptable Use",
    body: "You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. You agree not to abuse APIs, attempt unauthorized access, scrape other users' data, or use automated tools to disrupt service availability.",
  },
  {
    title: "4. Pricing, Payments & AI Credits",
    body: "Core tracking features are free forever. Paid AI access is offered as a single one-time prepaid pass listed in Indian Rupees (INR): ₹99 for 30 days including 100 AI credits. Payments are processed securely through Cashfree (UPI, cards, and netbanking) with zero auto-renewals. AI evaluations consume 10 credits per check and mock interview grading consumes 5 credits per attempt.",
  },
  {
    title: "5. Delivery of Digital Services",
    body: "All services are delivered digitally and instantaneously inside your Place-U dashboard upon successful payment verification. No physical goods are shipped.",
  },
  {
    title: "6. Refunds & Cancellations",
    body: "Because passes are one-time prepaid digital products with no recurring billing, you do not need to cancel a subscription. Duplicate or failed charges and eligible unused passes are handled under our Refunds & Cancellations Policy.",
  },
  {
    title: "7. Intellectual Property",
    body: "All software, branding, UI design, scoring rubrics, and platform content remain the intellectual property of Place-U. You retain ownership of your personal study notes and submitted interview responses.",
  },
  {
    title: "8. Limitation of Liability",
    body: "Place-U provides AI-generated readiness scores and mock interview feedback for educational guidance only and does not guarantee job offers or placement outcomes. To the maximum extent permitted by law, Place-U's total liability is limited to the amount paid by you in the preceding 30 days.",
  },
  {
    title: "9. Governing Law & Contact",
    body: "These Terms are governed by the laws of India, with jurisdiction in Lucknow, Uttar Pradesh. For questions regarding these Terms, please contact support@place-u.in.",
  },
] as const;

export default function TermsPage() {
  return (
    <PublicPageShell
      badge="Legal · Last updated December 2026"
      title="Terms and Conditions"
      subtitle="Please read these terms carefully before using Place-U or purchasing the ₹99 AI Top-Up Pass."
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
            Related pages:{" "}
            <Link href="/refunds" className="text-[var(--primary)] hover:underline">
              Refunds &amp; Cancellations
            </Link>{" "}
            ·{" "}
            <Link href="/pricing" className="text-[var(--primary)] hover:underline">
              Services &amp; INR Pricing
            </Link>{" "}
            ·{" "}
            <Link href="/contact" className="text-[var(--primary)] hover:underline">
              Contact Us
            </Link>
          </section>
        </CardContent>
      </Card>
    </PublicPageShell>
  );
}
