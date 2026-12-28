import type { CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Moon,
  PenLine,
  ScanSearch,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { OnyxIntro, ONYX_INTRO_HEAD_SCRIPT } from "@/components/landing/OnyxIntro";
import { PasteDemo } from "@/components/landing/PasteDemo";
import { OnyxMark } from "@/components/landing/OnyxMark";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { canonicalLink, faqLd, jsonLd, ORGANIZATION_LD, SOFTWARE_LD, WEBSITE_LD } from "@/lib/seo";
import { AuroraBackdrop, HeroPreview, Reveal, SpotlightCard } from "@/components/landing/LandingFx";
import { PricingTable } from "@/components/public/PricingTable";
import { PublicFooter, SkipToContent } from "@/components/public/PublicLayout";
import { WorkflowPreviews } from "@/components/landing/WorkflowPreviews";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        name: "description",
        content:
          "Paste-locked typed answers, writing replay and handwritten uploads for schools and colleges. See how work was made, then grade it all in one place.",
      },
      { property: "og:title", content: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        property: "og:description",
        content:
          "Paste-locked typed answers, writing replay and handwritten uploads for schools and colleges. See how work was made, then grade it all in one place.",
      },
      { property: "og:url", content: "https://workonyx.org" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        name: "twitter:description",
        content:
          "Paste-locked typed answers, writing replay and handwritten uploads for schools and colleges. See how work was made, then grade it all in one place.",
      },
    ],
    links: [canonicalLink("/")],
    scripts: [
      // Marks the intro as "seen" before first paint on repeat visits (see OnyxIntro).
      { children: ONYX_INTRO_HEAD_SCRIPT },
      jsonLd(ORGANIZATION_LD),
      jsonLd(WEBSITE_LD),
      jsonLd(SOFTWARE_LD),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: ShieldCheck,
    hue: "oklch(0.62 0.21 300)",
    title: "A paste-locked editor",
    body: "Copy, paste, right-click and text drag are blocked, on phones too. Every attempt is flagged to the teacher.",
  },
  {
    icon: Activity,
    hue: "oklch(0.64 0.21 345)",
    title: "Writing replay",
    body: "See how a typed answer came together: time spent typing, sudden jumps in text, and a playback of its revisions.",
  },
  {
    icon: ScanSearch,
    hue: "oklch(0.62 0.19 250)",
    title: "AI check, on demand",
    body: "Pick the submissions you're unsure about and run an AI check. It never runs on its own. Available on ORBIT and above.",
  },
  {
    icon: Camera,
    hue: "oklch(0.66 0.17 215)",
    title: "Handwritten or typed",
    body: "Capture pages with the camera, drag in scans, or upload multi-page PDFs. Typed answers get an on-screen math keyboard.",
  },
  {
    icon: PenLine,
    hue: "oklch(0.62 0.21 300)",
    title: "Grading in one place",
    body: "Zoom, annotate, comment and award marks. Fix any quiz answer after the fact. Rubric grading on ORBIT and above.",
  },
  {
    icon: Building2,
    hue: "oklch(0.64 0.21 345)",
    title: "Built for institutions",
    body: "Separate join links for teachers and students, then departments and classes. Institution plans start at ORBIT.",
  },
];

const FAQS = [
  {
    q: "What is ONYX?",
    a: "ONYX is an assignment platform for schools and colleges that shows teachers how work was made. Students write in a paste-locked editor or upload handwritten pages, and teachers review how typed answers were written and grade everything in one place.",
  },
  {
    q: "How does the locked typed editor work?",
    a: "Copy, paste, right-click and text drag are blocked in the typed editor, including on mobile keyboards. Any attempt shows a warning and is flagged to the teacher.",
  },
  {
    q: "Can ONYX prove a student used AI?",
    a: "No tool can prove that. ONYX gives you evidence instead: blocked paste attempts, typing time, sudden jumps in text and a replay of how the answer grew. On ORBIT and above you can also run an AI check on submissions you choose. You make the final call.",
  },
  {
    q: "Can students submit handwritten work?",
    a: "Yes. Students can capture pages with their camera, upload scans, or upload multi-page PDFs. Pages stay in order and are only visible to the student and their teachers.",
  },
  {
    q: "Who can use ONYX?",
    a: "ONYX has teacher, student and admin roles. Institutions can invite teachers and students with join links and organise them into departments and classes.",
  },
];

const PILLS = ["Paste-locked editor", "Writing replay", "Handwritten & typed"];

function Landing() {
  const { theme, toggle } = useTheme();

  return (
    <div className="landing relative isolate min-h-screen overflow-x-clip">
      <SkipToContent />
      <OnyxIntro />
      <AuroraBackdrop />

      <header className="glass lp-drop sticky top-0 z-40 mx-auto flex max-w-6xl items-center justify-between rounded-b-2xl px-5 py-3">
        <div className="flex items-center">
          <OnyxMark className="h-7 w-auto" />
        </div>
        <nav aria-label="Explore ONYX" className="hidden items-center gap-1 md:flex">
          <Button asChild variant="ghost" size="sm">
            <a href="#features">Features</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href="#demo">Try the editor</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/pricing">Pricing</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href="#faq">FAQ</a>
          </Button>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="md:hidden">
            <Link to="/pricing">Pricing</Link>
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </Button>
          <Button asChild size="sm">
            <Link to="/auth">Get started</Link>
          </Button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 focus:outline-none">
        <section className="grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="max-w-3xl">
            <div className="lp-rise" style={{ "--rd": 0 } as CSSProperties}>
              <span className="lp-chip inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-success" /> Stop policing. Start teaching.
              </span>
            </div>

            <h1
              className="lp-rise mt-6 text-4xl leading-[1.1] sm:text-5xl"
              style={{ "--rd": 1 } as CSSProperties}
            >
              Assignment software for schools, colleges and
              <br />
              <span className="relative inline-block">
                <span className="text-display lp-aurora-text">coaching centres.</span>
                <svg className="lp-scribble" viewBox="0 0 200 14" aria-hidden="true">
                  <defs>
                    <linearGradient id="lp-scribble-grad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0" style={{ stopColor: "var(--lp-g1)" }} />
                      <stop offset="0.5" style={{ stopColor: "var(--lp-g2)" }} />
                      <stop offset="1" style={{ stopColor: "var(--lp-g4)" }} />
                    </linearGradient>
                  </defs>
                  <path d="M3 9 C 28 3, 52 13, 82 7 S 140 2, 197 8" pathLength={1} />
                </svg>
              </span>
            </h1>

            <p
              className="lp-rise mt-6 max-w-xl text-lg text-muted-foreground"
              style={{ "--rd": 2 } as CSSProperties}
            >
              ONYX blocks paste, shows you how every typed answer was written, and keeps handwritten
              and typed work together for grading. Spend less time checking and more time teaching.
            </p>

            <div
              className="lp-rise mt-8 flex flex-wrap items-center gap-3"
              style={{ "--rd": 3 } as CSSProperties}
            >
              <span className="lp-beam">
                <Button asChild size="lg" className="rounded-[calc(var(--radius)-2px)]">
                  <Link to="/auth">
                    Start free <ArrowRight className="ml-1 size-4" />
                  </Link>
                </Button>
              </span>
              <Button asChild size="lg" variant="outline" className="bg-card/60 backdrop-blur">
                <a href="#demo">Try the paste lock</a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="border border-blue-300/70 bg-gradient-to-r from-blue-100/80 to-violet-100/80 font-semibold text-blue-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-transparent hover:from-blue-600 hover:to-violet-600 hover:text-white hover:shadow-md active:translate-y-0 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Link to="/auth" search={{ mode: "signin" }}>
                  Sign in
                </Link>
              </Button>
            </div>

            <ul
              className="lp-rise mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"
              style={{ "--rd": 4 } as CSSProperties}
            >
              {PILLS.map((p) => (
                <li key={p} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-success" /> {p}
                </li>
              ))}
            </ul>
          </div>

          <HeroPreview />
        </section>

        <section id="demo" className="scroll-mt-24 pb-24">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                Go on — <span className="text-display lp-aurora-text">try to paste.</span>
              </h2>
              <p className="mt-3 text-muted-foreground">
                This is the editor students write in. See what happens when they try to bring in
                text from somewhere else.
              </p>
            </div>
            <div className="mt-8">
              <PasteDemo />
            </div>
          </Reveal>
        </section>

        <section id="features" className="scroll-mt-24 pb-20" aria-labelledby="features-heading">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <h2
                id="features-heading"
                className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
              >
                Evidence, not guesswork.
              </h2>
              <p className="mt-3 text-muted-foreground">
                ONYX shows you how the work was made. You decide what it means.
              </p>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i % 3}>
                <SpotlightCard hue={f.hue} className="h-full p-6">
                  <span className="lp-icon">
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </section>

        <WorkflowPreviews />

        <section id="pricing" className="scroll-mt-24 pb-20" aria-labelledby="pricing-heading">
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-medium text-primary">ONYX plans</p>
            <h2 id="pricing-heading" className="mt-3 text-3xl font-semibold sm:text-4xl">
              Start free. Grow on your terms.
            </h2>
            <p className="mt-3 text-muted-foreground">
              From a first classroom to an institution-wide rollout.
            </p>
          </div>
          <PricingTable />
        </section>

        <section
          id="faq"
          className="mx-auto max-w-3xl scroll-mt-24 pb-20"
          aria-labelledby="faq-heading"
        >
          <h2
            id="faq-heading"
            className="text-center text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <Accordion type="single" collapsible className="mt-8">
            {FAQS.map((f, i) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="text-left" aria-controls={`faq-answer-${i}`}>
                  {f.q}
                </AccordionTrigger>
                <AccordionContent
                  id={`faq-answer-${i}`}
                  forceMount
                  className="text-muted-foreground [[data-state=closed]>&]:hidden"
                >
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <Reveal className="pb-24">
          <section className="lp-band px-6 py-12 text-center sm:px-12 sm:py-16">
            <h2 className="mx-auto max-w-2xl text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
              Spend your time teaching, not checking.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-white/80">
              Set up a class, post an assignment, and see how every answer was written.
            </p>
            <Button asChild size="lg" className="mt-7 bg-white text-neutral-900 hover:bg-white/90">
              <Link to="/auth">
                Start free <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
          </section>
        </Reveal>
      </main>

      <PublicFooter />
    </div>
  );
}
