"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  Code2,
  GitBranch,
  Layers,
  MessageSquareCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import {
  BeforeAfterSlider,
  MagneticButton,
  RollingNumber,
  ScrollProgressBar,
  SPRING_SNAPPY,
  SpotlightCard,
  TiltCard,
} from "@/components/craft/MotionPrimitives";
import { OrbitGlobe } from "@/components/craft/OrbitGlobe";
import { ScrollOrbitalSequence } from "@/components/craft/ScrollOrbitalSequence";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KulhadIcon } from "@/components/ui/kulhad-icon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PreviewTab = "score" | "companies" | "platforms";

const PLATFORMS = [
  {
    name: "LeetCode",
    accent: "#F59E0B",
    metric: "312 Solved",
    detail: "Difficulty breakdown, contest rating, topic tags, and recent accepted runs.",
  },
  {
    name: "Codeforces",
    accent: "#38BDF8",
    metric: "1685 Expert",
    detail: "Rating trajectory, problem ratings (800–2400+), and tag mastery.",
  },
  {
    name: "CodeChef",
    accent: "#10B981",
    metric: "4★ · 1862",
    detail: "Star tier (1★–7★), global & country rank, and division contest history.",
  },
  {
    name: "HackerRank",
    accent: "#2DD4BF",
    metric: "5★ Badges",
    detail: "Verified skill certificates, golden badges, and domain scores.",
  },
  {
    name: "GitHub",
    accent: "#52525B",
    metric: "42 Commits/30d",
    detail: "Public repositories, stars, language mix, and 30-day commit cadence.",
  },
] as const;

const COMPANIES = [
  { name: "Google", role: "SWE New Grad", match: 86, focus: "Graphs, DP & System Design" },
  { name: "Razorpay", role: "Backend SDE-1", match: 84, focus: "SQL, Concurrency & APIs" },
  { name: "Amazon", role: "SDE-1", match: 82, focus: "Trees, Sliding Window & LPs" },
  { name: "Microsoft", role: "SWE", match: 80, focus: "Strings, OS & Clean Code" },
  { name: "Atlassian", role: "Grad Engineer", match: 79, focus: "Rate Limiter LLD & GitHub" },
  { name: "Flipkart", role: "SDE-1", match: 78, focus: "Contest Speed & DBMS Indexing" },
  { name: "Adobe", role: "Member of Tech Staff", match: 77, focus: "C++/Java OOP & Memory" },
  { name: "Uber", role: "Software Engineer", match: 76, focus: "Shortest Paths & Scalability" },
  { name: "Goldman Sachs", role: "Analyst Engineer", match: 81, focus: "Math, DP & Probability" },
  { name: "PhonePe", role: "SDE-1", match: 83, focus: "Distributed Systems & Java" },
  { name: "CRED", role: "Backend Engineer", match: 79, focus: "Clean Architecture & SQL" },
  { name: "Swiggy", role: "SDE-1", match: 80, focus: "LLD Machine Coding & DSA" },
  { name: "Zomato", role: "SDE-1", match: 81, focus: "DSA Speed & Product Thinking" },
  { name: "Morgan Stanley", role: "Tech Analyst", match: 78, focus: "CS Core & Concurrency" },
  { name: "TCS Digital", role: "Systems Engineer", match: 91, focus: "Aptitude & Core DSA" },
] as const;

const STORY_STEPS = [
  {
    step: "01",
    title: "Link your 5 handles once",
    body: "Enter your LeetCode, Codeforces, CodeChef, HackerRank, and GitHub usernames. Background workers fetch and normalize every metric automatically.",
  },
  {
    step: "02",
    title: "Score your 5 readiness pillars",
    body: "Place-U weights DSA (40%), Company Semantic Fit (25%), CS Core (15%), Aptitude (10%), and Mock Interviews (10%) into one transparent 0–100 score.",
  },
  {
    step: "03",
    title: "Match against 15 hiring rubrics",
    body: "See exact topic gaps for Google, Amazon, Microsoft, Atlassian, Razorpay, and 10 more recruiters—paired with an actionable 7-day focus plan.",
  },
  {
    step: "04",
    title: "Lock retention with SM-2 & Mocks",
    body: "Weak concepts flow straight into your SM-2 spaced-repetition queue while timed AI mock interviews sharpen your verbal explanations.",
  },
] as const;

const FEATURES = [
  {
    index: "01",
    span: "lg:col-span-2",
    icon: Brain,
    title: "Semantic Match Across 15 Top Companies",
    description:
      "Compare your merged coding profile, GitHub repos, and CS depth against real hiring benchmarks at Google, Amazon, Microsoft, Atlassian, Razorpay, and 10 more recruiters.",
  },
  {
    index: "02",
    span: "lg:col-span-1",
    icon: Layers,
    title: "Transparent 0–100 Score",
    description:
      "Every point is traceable across DSA (40%), Company Fit (25%), CS Core (15%), Aptitude (10%), and Mock Interviews (10%).",
  },
  {
    index: "03",
    span: "lg:col-span-1",
    icon: MessageSquareCode,
    title: "Timed AI Mock Interviews",
    description:
      "Answer real DSA, DBMS, OS, CN, and OOP prompts under a countdown timer with instant rubric scoring and missing-point feedback.",
  },
  {
    index: "04",
    span: "lg:col-span-2",
    icon: BookOpen,
    title: "32-Topic CS Core & Aptitude Workspace",
    description:
      "Track DBMS, OS, Computer Networks, and OOP mastery with autosaving personal notes, plus quantitative & logical aptitude speed analytics.",
  },
  {
    index: "05",
    span: "lg:col-span-2",
    icon: RotateCcw,
    title: "SM-2 Spaced-Repetition Engine",
    description:
      "Never forget a DP state transition or B+ Tree property before interviews. Rate recall quality and let SM-2 schedule your exact review cadence.",
  },
  {
    index: "06",
    span: "lg:col-span-1",
    icon: ShieldCheck,
    title: "Resilient Multi-Model AI",
    description:
      "Automatic model fallback and zero-lock-in snapshots ensure your placement dashboard stays fast even during peak campus drive weeks.",
  },
] as const;

const PLANS = [
  {
    name: "Free Forever",
    price: "₹0",
    period: "always free",
    badge: null,
    highlight: false,
    cta: "Start for Free",
    href: "/register",
    points: [
      "Sync all 5 coding platforms",
      "32 CS Core topics + autosave notes",
      "Aptitude speed & accuracy tracker",
      "SM-2 daily revision scheduler",
    ],
  },
  {
    name: "AI Top-Up Pass",
    price: "₹99",
    period: "30 days",
    badge: "Single Plan",
    highlight: true,
    cta: "Get ₹99 Top-Up",
    href: "/register",
    points: [
      "Everything in Free Forever",
      "100 AI credits included",
      "AI Placement Score + 7-Day Plan",
      "65-Company Match & Mock Interviews",
      "One-time payment via Cashfree UPI — unused days stack",
    ],
  },
] as const;

const PREVIEW_TABS: { id: PreviewTab; label: string; route: string }[] = [
  { id: "score", label: "Placement Cockpit", route: "place-u.app / dashboard" },
  { id: "companies", label: "65-Company Match", route: "place-u.app / ai-analysis" },
  { id: "platforms", label: "5-Platform Sync", route: "place-u.app / coding-profiles" },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("score");
  const [megaOpen, setMegaOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);
  const galleryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 140 && y > lastScrollY.current + 8) {
        setHeaderHidden(true);
        setMegaOpen(false);
      } else if (y < lastScrollY.current - 6 || y < 80) {
        setHeaderHidden(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const currentRoute =
    PREVIEW_TABS.find((t) => t.id === activeTab)?.route ?? "place-u.app / dashboard";

  return (
    <div className="min-h-screen bg-transparent text-[var(--foreground)]">
      <ScrollProgressBar />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--on-primary)]"
      >
        Skip to main content
      </a>

      {/* Hide-and-Return Architectural Header with Mega Menu */}
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--canvas)]/78 backdrop-blur-xl transition-transform duration-300",
          headerHidden ? "-translate-y-full" : "translate-y-0",
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" aria-label="Place-U Home">
            <BrandLogo size="md" />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-[var(--muted-foreground)] md:flex"
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setMegaOpen((prev) => !prev)}
                aria-expanded={megaOpen}
                className="inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-[var(--foreground)]"
              >
                <span>Platforms</span>
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", megaOpen && "rotate-180")}
                />
              </button>

              {megaOpen ? (
                <div
                  onMouseLeave={() => setMegaOpen(false)}
                  className="absolute left-1/2 top-10 z-50 w-[520px] -translate-x-1/2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/95 p-4 shadow-xl backdrop-blur-xl"
                >
                  <p className="mb-3 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    5 Live Telemetry Connectors
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {PLATFORMS.map((p) => (
                      <a
                        key={p.name}
                        href="#platforms"
                        onClick={() => setMegaOpen(false)}
                        className="rounded-xl border border-transparent p-2.5 transition-colors hover:border-[var(--border)] hover:bg-[var(--card)]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-xs font-semibold text-[var(--foreground)]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.accent }}
                            />
                            {p.name}
                          </span>
                          <span className="font-mono-num text-[10px] text-[var(--primary)]">
                            {p.metric}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[11px] text-[var(--muted-foreground)]">
                          {p.detail}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <a href="#workflow" className="transition-colors hover:text-[var(--foreground)]">
              Workflow
            </a>
            <a href="#features" className="transition-colors hover:text-[var(--foreground)]">
              Capabilities
            </a>
            <a href="#pricing" className="transition-colors hover:text-[var(--foreground)]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
            <MagneticButton>
              <Button size="sm" asChild>
                <Link href="/register">
                  Get Started <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </MagneticButton>
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* Editorial Hero Section */}
        <section className="relative border-b border-[var(--border)]">
          <div className="mx-auto max-w-7xl px-6 pb-20 pt-16 lg:pb-24 lg:pt-22">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/90 px-3.5 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-2xs backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span>5 Coding Platforms · AI Placement Score · SM-2 Spaced Revision</span>
              </div>

              <h1 className="font-display text-balance mx-auto mt-6 text-[length:clamp(2.5rem,5vw,4.1rem)] leading-[1.08] tracking-[-0.035em] font-semibold">
                Turn scattered coding practice into{" "}
                <span className="font-editorial text-gradient-brand font-normal">
                  campus placement offers.
                </span>
              </h1>

              <p className="text-pretty mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--muted-foreground)] sm:text-lg">
                Unify LeetCode, Codeforces, CodeChef, HackerRank, and GitHub into one calm
                command center—complete with 65-company matching, CS core notes, and AI mock
                interviews.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <MagneticButton>
                  <Button size="lg" asChild>
                    <Link href="/register">
                      Start Tracking Free <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </MagneticButton>
                <Button size="lg" variant="outline" asChild>
                  <a href="#pricing">Explore Passes (from ₹99)</a>
                </Button>
              </div>
            </div>

            {/* Interactive Browser-Framed Live Product Preview */}
            <div className="mx-auto mt-14 max-w-5xl rounded-[24px] border border-[var(--border-strong)] bg-[var(--surface)]/90 p-3 shadow-xl backdrop-blur-xl sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="font-mono-num ml-2 text-xs text-[var(--muted-foreground)]">
                    {currentRoute}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Interactive dashboard preview"
                  className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--muted)]/70 p-1"
                >
                  {PREVIEW_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "relative cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "text-[var(--foreground)]"
                            : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="landing-preview-tab"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-0 rounded-lg bg-[var(--card)] shadow-2xs"
                          />
                        ) : null}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeTab === "score" ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 md:col-span-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display text-sm font-semibold">AI Placement Score</p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          Weighted across 5 core placement dimensions
                        </p>
                      </div>
                      <Badge variant="success">Top Tier Ready</Badge>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-6">
                      <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-[var(--primary)] bg-[var(--surface)] shadow-glow">
                        <div className="text-center">
                          <RollingNumber value={84} className="text-3xl font-bold" />
                          <p className="font-mono-num text-[10px] text-[var(--muted-foreground)]">
                            / 100
                          </p>
                        </div>
                      </div>
                      <div className="grid flex-1 grid-cols-2 gap-3 text-xs">
                        {[
                          ["DSA Practice", "88%"],
                          ["Company Fit", "81%"],
                          ["CS Subjects", "79%"],
                          ["Mock Interviews", "86%"],
                        ].map(([label, val]) => (
                          <div
                            key={label}
                            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5"
                          >
                            <p className="text-[11px] text-[var(--muted-foreground)]">{label}</p>
                            <p className="font-mono-num mt-0.5 text-sm font-semibold">{val}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 md:col-span-4">
                    <p className="font-display text-sm font-semibold">Top Company Matches</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Live semantic similarity
                    </p>
                    <div className="mt-4 space-y-2.5">
                      {[
                        ["Google", "86%"],
                        ["Razorpay", "84%"],
                        ["Amazon", "82%"],
                        ["Atlassian", "79%"],
                      ].map(([company, score]) => (
                        <div
                          key={company}
                          className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                        >
                          <span className="font-medium">{company}</span>
                          <span className="font-mono-num font-semibold text-[var(--primary)]">
                            {score}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : activeTab === "companies" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {COMPANIES.slice(0, 6).map((co) => (
                    <div
                      key={co.name}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold">{co.name}</p>
                          <p className="text-[11px] text-[var(--muted-foreground)]">{co.role}</p>
                        </div>
                        <span className="font-mono-num rounded-lg bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                          {co.match}%
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                        Key focus: {co.focus}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {PLATFORMS.map((plat) => (
                    <div
                      key={plat.name}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-xs font-semibold">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: plat.accent }}
                          />
                          {plat.name}
                        </span>
                        <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                          Synced
                        </Badge>
                      </div>
                      <p className="font-mono-num mt-3 text-base font-bold">{plat.metric}</p>
                      <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                        Auto-updated
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Interactive 3D OrbitGlobe Telemetry Section */}
        <section id="platforms" className="mx-auto max-w-7xl px-6 py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge className="mb-3">Live Orbital Telemetry</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                All 5 coding platforms,{" "}
                <span className="font-editorial text-gradient-brand font-normal">
                  zero manual tracking.
                </span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
                Add your handles once and drag the interactive telemetry globe to inspect how
                Place-U connects LeetCode, Codeforces, CodeChef, HackerRank, and GitHub directly
                into company hiring rubrics.
              </p>

              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { num: 5, label: "Platforms" },
                  { num: 65, label: "Companies" },
                  { num: 32, label: "CS Topics" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3.5"
                  >
                    <p className="text-2xl font-bold text-[var(--primary)]">
                      <RollingNumber value={stat.num} />
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <SpotlightCard className="rounded-3xl border border-[var(--border)] bg-[var(--surface)]/85 p-4 shadow-md backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between px-2">
                  <span className="font-mono-num text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                    Interactive 3D Network · Drag to rotate
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--success)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
                    Live Sync Ready
                  </span>
                </div>
                <OrbitGlobe className="h-80 w-full cursor-grab active:cursor-grabbing sm:h-96" />
              </SpotlightCard>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PLATFORMS.map((plat) => (
              <TiltCard key={plat.name}>
                <Card className="h-full transition-colors hover:border-[var(--primary)]/50">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: plat.accent }}
                        />
                        {plat.name}
                      </span>
                      {plat.name === "GitHub" ? (
                        <GitBranch className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                      ) : (
                        <Code2 className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
                      )}
                    </div>
                    <p className="font-mono-num pt-2 text-lg font-bold">{plat.metric}</p>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                      {plat.detail}
                    </p>
                  </CardContent>
                </Card>
              </TiltCard>
            ))}
          </div>
        </section>

        {/* Before / After Interactive Comparison */}
        <section className="border-y border-[var(--border)] bg-[var(--surface)]/55 py-20">
          <div className="mx-auto max-w-5xl px-6">
            <div className="mb-8 max-w-2xl">
              <Badge className="mb-3">Why Place-U</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                Replace scattered spreadsheets with one signal-first cockpit.
              </h2>
            </div>

            <BeforeAfterSlider
              beforeTitle="Before: 5 Tabs + Spreadsheets"
              afterTitle="After: Place-U Cockpit"
              beforeContent={
                <div className="flex h-full flex-col justify-center bg-[var(--muted)]/50 p-6 sm:p-10">
                  <p className="font-mono-num text-xs font-semibold uppercase tracking-wider text-[var(--danger)]">
                    Fragmented Prep
                  </p>
                  <ul className="mt-4 space-y-2.5 text-sm text-[var(--muted-foreground)]">
                    <li>• Manually copying LeetCode &amp; Codeforces counts into Notion</li>
                    <li>• Guessing which topics Google or Razorpay weight highest</li>
                    <li>• Forgetting OS &amp; DBMS concepts 2 weeks before OA season</li>
                    <li>• Zero objective signal on whether you are interview-ready</li>
                  </ul>
                </div>
              }
              afterContent={
                <div className="flex h-full flex-col justify-center bg-[var(--card)] p-6 sm:p-10">
                  <p className="font-mono-num text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                    Place-U Unified System
                  </p>
                  <ul className="mt-4 space-y-2.5 text-sm text-[var(--foreground)]">
                    <li>• Automatic 5-platform sync with one-click telemetry refresh</li>
                    <li>• Exact 0–100 placement score + 65-company semantic match</li>
                    <li>• SM-2 spaced repetition locks DSA &amp; CS Core into memory</li>
                    <li>• Timed AI mock interviews with rubric-level gap reports</li>
                  </ul>
                </div>
              }
            />
          </div>
        </section>

        {/* Pinned Storytelling Workflow */}
        <section id="workflow" className="mx-auto max-w-7xl px-6 py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
              <Badge className="mb-3">How It Works</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                Four calm steps from first solve to final offer.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
                Designed around how engineering placements actually work—combining verified coding
                output, CS fundamentals, aptitude speed, and interview articulation.
              </p>
              <ScrollOrbitalSequence />
            </div>

            <div className="space-y-4 lg:col-span-7">
              {STORY_STEPS.map((item) => (
                <SpotlightCard
                  key={item.step}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
                >
                  <div className="flex items-start gap-4">
                    <span className="font-mono-num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-semibold">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted-foreground)]">
                        {item.body}
                      </p>
                    </div>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Capabilities */}
        <section
          id="features"
          className="border-y border-[var(--border)] bg-[var(--surface)]/55 py-20"
        >
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <Badge className="mb-3">Engineered for Placements</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                Every tool you need, built into one cohesive system.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {FEATURES.map(({ index, span, icon: Icon, title, description }) => (
                <SpotlightCard
                  key={title}
                  className={cn(
                    "rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 transition-colors hover:border-[var(--border-strong)]",
                    span,
                  )}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[var(--muted-foreground)]">
                      {index}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)] sm:text-sm">
                    {description}
                  </p>
                </SpotlightCard>
              ))}
            </div>
          </div>
        </section>

        {/* Draggable 65-Company Momentum Gallery */}
        <section className="mx-auto max-w-7xl overflow-hidden px-6 py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <Badge className="mb-3">15 Target Recruiters</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                Benchmarked against real hiring bars.
              </h2>
            </div>
            <p className="font-mono-num text-xs text-[var(--muted-foreground)]">
              Drag horizontally to explore →
            </p>
          </div>

          <div ref={galleryRef} className="overflow-hidden">
            <motion.div
              drag="x"
              dragConstraints={galleryRef}
              className="flex w-max cursor-grab gap-4 pb-2 active:cursor-grabbing"
            >
              {COMPANIES.map((co) => (
                <div
                  key={co.name}
                  className="w-64 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-display text-sm font-semibold">{co.name}</p>
                      <p className="text-[11px] text-[var(--muted-foreground)]">{co.role}</p>
                    </div>
                    <Badge variant="default" className="font-mono-num text-[11px]">
                      {co.match}%
                    </Badge>
                  </div>
                  <p className="mt-3 text-xs text-[var(--muted-foreground)]">{co.focus}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Pricing & Recharge Passes */}
        <section
          id="pricing"
          className="border-t border-[var(--border)] bg-[var(--surface)]/55 py-20"
        >
          <div className="mx-auto max-w-7xl px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge className="mb-3">Transparent Recharge Passes</Badge>
              <h2 className="font-display text-balance text-[length:clamp(1.75rem,3vw,2.45rem)] leading-[1.14] tracking-[-0.03em] font-semibold">
                Track free forever. Recharge only when you need AI.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                Zero auto-renewals or surprise subscriptions. Pay with UPI, cards, or netbanking
                via Cashfree to unlock AI readiness reports, company matching, and mock interviews.
              </p>
            </div>

            <div className="mx-auto mt-12 grid max-w-3xl grid-cols-1 gap-5 md:grid-cols-2">
              {PLANS.map((plan) => (
                <Card
                  key={plan.name}
                  className={
                    plan.highlight
                      ? "card-lift flex flex-col justify-between border-[var(--primary)] ring-1 ring-[var(--primary)]/35 shadow-glow"
                      : "card-lift flex flex-col justify-between"
                  }
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{plan.name}</CardTitle>
                      {plan.badge ? (
                        <Badge variant={plan.highlight ? "default" : "secondary"}>
                          {plan.badge}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-baseline gap-1.5 pt-3">
                      <span className="font-mono-num text-3xl font-bold">{plan.price}</span>
                      <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                        / {plan.period}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between space-y-6">
                    <ul className="space-y-2.5 text-xs text-[var(--muted-foreground)]">
                      {plan.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant={plan.highlight ? "default" : "outline"}
                      className="w-full"
                      asChild
                    >
                      <Link href={plan.href}>{plan.cta}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Kulhad UPI Supporter Banner */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <KulhadIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Enjoying Place-U?</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Send a voluntary 0%-commission UPI chai tip on Kulhad to support ongoing
                    development.
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <a
                  href="https://kulhad.co/place-u"
                  target="_blank"
                  rel="noreferrer"
                >
                  <KulhadIcon className="h-4 w-4 text-[var(--primary)]" />
                  <span>Support on Kulhad</span>
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Footer */}
      <footer className="border-t border-[var(--border)] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[var(--muted-foreground)]">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span>· Operated by Aditya (Legal Name: Aditya)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/policies" className="transition-colors hover:text-[var(--foreground)]">
              All Policies &amp; Pricing
            </Link>
            <Link href="/pricing" className="transition-colors hover:text-[var(--foreground)]">
              Pricing &amp; Plans
            </Link>
            <Link href="/contact" className="transition-colors hover:text-[var(--foreground)]">
              Contact Us
            </Link>
            <Link href="/terms" className="transition-colors hover:text-[var(--foreground)]">
              Terms &amp; Conditions
            </Link>
            <Link href="/refunds" className="transition-colors hover:text-[var(--foreground)]">
              Refunds &amp; Cancellations
            </Link>
            <Link href="/login" className="transition-colors hover:text-[var(--foreground)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
