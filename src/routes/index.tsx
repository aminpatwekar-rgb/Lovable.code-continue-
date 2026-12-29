import type { CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Moon,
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
import {
  canonicalLink,
  faqLd,
  jsonLd,
  ORGANIZATION_LD,
  PROMO_VIDEO_EMBED_URL,
  PROMO_VIDEO_LD,
  SOFTWARE_LD,
  WEBSITE_LD,
} from "@/lib/seo";
import { HeroPreview, Reveal } from "@/components/landing/LandingFx";
import { PricingTable } from "@/components/public/PricingTable";
import { PublicFooter } from "@/components/public/PublicLayout";
import { WorkflowPreviews } from "@/components/landing/WorkflowPreviews";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        name: "description",
        content:
          "Paste-locked assignments, writing replay and handwritten grading for schools and colleges. See how work was made in one place.",
      },
      { property: "og:title", content: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        property: "og:description",
        content:
          "Paste-locked assignments, writing replay and handwritten grading for schools and colleges. See how work was made in one place.",
      },
      { property: "og:url", content: "https://workonyx.org" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "ONYX: Paste-Locked Assignments & Writing Replay for Schools" },
      {
        name: "twitter:description",
        content:
          "Paste-locked assignments, writing replay and handwritten grading for schools and colleges. See how work was made in one place.",
      },
    ],
    links: [canonicalLink("/")],
    scripts: [
      // Marks the intro as "seen" before first paint on repeat visits (see OnyxIntro).
      { children: ONYX_INTRO_HEAD_SCRIPT },
      jsonLd(ORGANIZATION_LD),
      jsonLd(WEBSITE_LD),
      jsonLd(SOFTWARE_LD),
      jsonLd(PROMO_VIDEO_LD),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    title: "A paste-locked editor",
    body: "Copy, paste, right-click and text drag are blocked, on phones too. Every attempt is flagged to the teacher.",
    to: "/paste-locked-assignments" as const,
    cta: "How paste-locking works",
  },
  {
    title: "Writing replay",
    body: "See how a typed answer came together: time spent typing, sudden jumps in text, and a playback of its revisions.",
    to: "/writing-replay" as const,
    cta: "How writing replay works",
  },
  {
    title: "AI check, on demand",
    body: "Pick the submissions you're unsure about and run an AI check. It never runs on its own. Available on ORBIT and above.",
  },
  {
    title: "Handwritten or typed",
    body: "Capture pages with the camera, drag in scans, or upload multi-page PDFs. Typed answers get an on-screen math keyboard.",
    to: "/handwritten-grading" as const,
    cta: "Explore handwritten grading",
  },
  {
    title: "Grading in one place",
    body: "Zoom, annotate, comment and award marks. Fix any quiz answer after the fact. Rubric grading on ORBIT and above.",
  },
  {
    title: "Built for institutions",
    body: "Separate join links for teachers and students, then departments and classes. Institution plans start at ORBIT.",
  },
];

const FAQS = [
  {
    q: "What is ONYX?",
    a: "ONYX is assignment software for schools, colleges and coaching centres that shows teachers how work was made. Students write in a paste-locked editor or upload handwritten pages, and teachers review how typed answers were written and grade everything in one place.",
  },
  {
    q: "How does the locked typed editor work?",
    a: "Copy, paste, right-click and text drag are blocked in the typed editor, including on mobile keyboards. Any attempt shows a warning and is flagged to the teacher.",
  },
  {
    q: "Can ONYX prove a student used AI?",
    a: "No tool can prove that. ONYX gives you evidence instead: blocked paste attempts, typing time, sudden jumps in text and a replay of how the answer was typed. On ORBIT and above you can also run an AI check on submissions you choose. You make the final call.",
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
      <OnyxIntro />
      <div className="sticky top-0 z-40 border-b border-border bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <div className="flex items-center">
          <OnyxMark className="size-10" />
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
          <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button asChild size="sm">
            <Link to="/auth">Get started</Link>
          </Button>
        </div>
      </header>
      </div>

      <main className="mx-auto max-w-6xl px-5">
        <section className="grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="max-w-3xl">
            <div className="lp-rise" style={{ "--rd": 0 } as CSSProperties}>
              <p className="text-base font-medium text-primary">Built for schools and colleges</p>
            </div>

            <h1
              className="lp-rise mt-4 text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]"
              style={{ "--rd": 1 } as CSSProperties}
            >
              Assignment software for schools, colleges and coaching centres.
            </h1>

            <p
              className="lp-rise mt-6 max-w-xl text-lg text-muted-foreground"
              style={{ "--rd": 2 } as CSSProperties}
            >
              ONYX is assignment software that blocks paste, replays how each typed answer was
              written, and keeps handwritten and typed work in one grading queue.
            </p>

            <div
              className="lp-rise mt-8 flex flex-wrap items-center gap-3"
              style={{ "--rd": 3 } as CSSProperties}
            >
              <Button asChild size="lg">
                  <Link to="/auth">
                    Start free
                  </Link>
                </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#demo">Try the paste lock</a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="link"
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
                <li key={p} className="inline-flex items-center gap-1.5"> {p}
                </li>
              ))}
            </ul>
          </div>

          <HeroPreview />
        </section>

        <section id="demo" className="scroll-mt-24 pb-24">
          <Reveal>
            <div className="max-w-2xl">
              <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                Go on, try to paste.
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
            <div className="max-w-2xl">
              <h2
                id="features-heading"
                className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
              >
                See how the work was made
              </h2>
              <p className="mt-3 text-muted-foreground">
                ONYX records paste attempts, typing time, and revisions. You decide what they mean.
              </p>
            </div>
          </Reveal>
          <dl className="mt-10 border-t border-foreground/80">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="grid gap-2 border-b border-border py-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10"
              >
                <dt className="text-xl font-semibold tracking-tight">{f.title}</dt>
                <dd className="max-w-prose leading-relaxed text-muted-foreground">
                  {f.body}
                  {"to" in f && f.to ? (
                    <div className="mt-2">
                      <Link
                        to={f.to}
                        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                      >
                        {f.cta}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <WorkflowPreviews />

        <section id="video" className="scroll-mt-24 pb-20" aria-labelledby="video-heading">
          <Reveal>
            <div className="max-w-2xl">
              <h2
                id="video-heading"
                className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
              >
                Watch ONYX in 60 seconds
              </h2>
              <p className="mt-3 text-muted-foreground">
                See how paste-locked assignments, typing playback, and grading work together in a
                real classroom workflow.
              </p>
            </div>
            <div className="mt-8 aspect-video w-full overflow-hidden rounded-2xl border border-border bg-muted">
              <iframe
                src={PROMO_VIDEO_EMBED_URL}
                title="AI Detectors Fail. Block Copy-Paste Instead. | ONYX"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                AI Detectors Fail. Block Copy-Paste Instead. | ONYX
              </span>{" "}
              — captions and full overview available on{" "}
              <a
                href="https://www.youtube.com/watch?v=frZuSxAdkQ8"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                YouTube (@WorkONYX)
              </a>
              .
            </p>
          </Reveal>
        </section>

        <section id="pricing" className="scroll-mt-24 pb-20" aria-labelledby="pricing-heading">
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-medium text-primary">ONYX plans</p>
            <h2 id="pricing-heading" className="mt-3 text-3xl font-semibold sm:text-4xl">
              Start free, upgrade when you need more
            </h2>
            <p className="mt-3 text-muted-foreground">
              Run one class for free, or roll ONYX out across schools, colleges and coaching
              centres.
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
            className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <Accordion type="single" collapsible className="mt-8">
            {FAQS.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
                <AccordionContent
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
              Try ONYX with your next assignment.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-white/80">
              Set up a class, post an assignment, and review how each answer was written.
            </p>
            <Button asChild size="lg" className="mt-7 bg-white text-neutral-900 hover:bg-white/90">
              <Link to="/auth">
                Start free
              </Link>
            </Button>
          </section>
        </Reveal>
      </main>

      <PublicFooter />
    </div>
  );
}
