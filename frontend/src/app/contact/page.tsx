import type { Metadata } from "next";
import Link from "next/link";
import { Clock, ExternalLink, Mail, MapPin, ShieldCheck } from "lucide-react";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KulhadIcon } from "@/components/ui/kulhad-icon";

export const metadata: Metadata = {
  title: "Contact Us — Place-U",
  description: "Contact Place-U for account support, billing inquiries, and refund requests.",
};

export default function ContactPage() {
  return (
    <PublicPageShell
      badge="Support & Inquiries"
      title="Contact Us"
      subtitle="Need help with your Place-U account, coding platform syncs, AI credits, or a payment? Reach our support team directly using the details below."
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-[var(--primary)]" />
              <span>Email Support</span>
            </CardTitle>
            <CardDescription>For general help, technical issues, and billing queries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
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
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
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
            <CardDescription>Registered operating address &amp; support hours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[var(--muted-foreground)]">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider">Legal Business Name</p>
              <p className="mt-1 font-medium text-[var(--foreground)]">Aditya</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider">Operating / Brand Name</p>
              <p className="mt-1 font-medium text-[var(--foreground)]">Place-U</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider">Address</p>
              <p className="mt-1 text-[var(--foreground)]">
                Lucknow, Uttar Pradesh, India
              </p>
            </div>
            <div className="flex items-start gap-2.5 pt-1 text-xs">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
              <span>
                Support Hours: Monday – Saturday, 10:00 AM – 6:00 PM IST. We aim to respond within
                24–48 business hours.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
              <span>Payment &amp; Policy Links</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button variant="outline" size="sm" asChild>
              <Link href="/pricing">Services &amp; INR Pricing</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/terms">Terms &amp; Conditions</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/refunds">Refunds &amp; Cancellations</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KulhadIcon className="h-4 w-4 text-[var(--warning)]" />
              <span>Supporter Community</span>
            </CardTitle>
            <CardDescription>
              Direct UPI support page on Kulhad for voluntary chai tips and community support.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="secondary" size="sm" asChild>
              <a href="https://kulhad.co/place-u" target="_blank" rel="noreferrer">
                <KulhadIcon className="h-4 w-4 text-[var(--warning)]" />
                <span>Open Kulhad Page</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-60" />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </PublicPageShell>
  );
}
