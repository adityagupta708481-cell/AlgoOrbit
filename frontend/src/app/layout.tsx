import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Place-U — College Placement Command Center",
    template: "%s — Place-U",
  },
  description:
    "Unify LeetCode, Codeforces, CodeChef, HackerRank & GitHub with 32 CS subjects, SM-2 spaced repetition, AI company matching, and timed mock interviews.",
  openGraph: {
    title: "Place-U — College Placement Command Center",
    description:
      "Track 5 coding platforms, master 32 CS topics, run SM-2 daily revisions, and benchmark readiness against 65 top tech companies.",
    type: "website",
    siteName: "Place-U",
  },
  twitter: {
    card: "summary_large_image",
    title: "Place-U — College Placement Command Center",
    description:
      "One calm, unified workspace for your 5 coding profiles, CS fundamentals, spaced repetition, and AI placement readiness.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#18181b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen overflow-x-hidden antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
