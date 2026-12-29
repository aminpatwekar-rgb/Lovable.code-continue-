import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/stop-students-copy-pasting-essays";
const PAGE_TITLE = "How to Stop Students Copy-Pasting Essays — ONYX";
const PAGE_DESCRIPTION =
  "Practical ways to prevent copy-pasting on typed homework and essays using paste-locked editors, writing replay, and clearer assignment design.";

const FAQS = [
  {
    q: "How can teachers stop students from copy-pasting essays online?",
    a: "Use an editor that disables copy, paste, right-click, and text dragging, require students to draft inside that workspace, and review typing history or revision playback when marking.",
  },
  {
    q: "Does blocking copy and paste stop ChatGPT cheating completely?",
    a: "No single setting stops every workaround—a student could still read from a second device and retype. Blocking paste removes the effortless shortcut, and writing replay shows pacing and revision patterns so teachers can follow up thoughtfully.",
  },
  {
    q: "Should teachers punish every blocked paste attempt automatically?",
    a: "No. Sometimes students try to paste quotes or notes out of habit. Treat a paste flag as a prompt to review the writing replay or ask a quick question about the student's work.",
  },
];

export const Route = createFileRoute("/stop-students-copy-pasting-essays")({
  head: () => ({
    ...publicHead(PAGE_PATH, PAGE_TITLE, PAGE_DESCRIPTION),
    scripts: [
      jsonLd({
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": `${SITE_URL}${PAGE_PATH}#webpage`,
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        url: `${SITE_URL}${PAGE_PATH}`,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      }),
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Article",
        "@id": `${SITE_URL}${PAGE_PATH}#article`,
        headline: "How to stop students from copy-pasting essays and typed assignments",
        description: PAGE_DESCRIPTION,
        image: `${SITE_URL}/icon-512.png`,
        datePublished: "2026-12-29",
        dateModified: "2026-12-29",
        mainEntityOfPage: { "@id": `${SITE_URL}${PAGE_PATH}#webpage` },
        author: { "@id": ORGANIZATION_ID },
        publisher: { "@id": ORGANIZATION_ID },
        isPartOf: { "@id": WEBSITE_ID },
      }),
      jsonLd(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Stop Copy-Pasting Essays", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: StopCopyPastingPage,
});

function StopCopyPastingPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Teacher guide</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          How to stop students from copy-pasting essays and typed assignments
        </h1>
        <p className="mt-3 text-xs text-muted-foreground">
          Published <time dateTime="2026-12-29">29 December 2026</time>
        </p>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Whether students copy from a website, a friend's document, or an AI chatbot, the fastest
          shortcut is still Ctrl+V. Preventing copy-pasting starts with changing where students
          write—and pairing friction with transparent drafting evidence.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Try ONYX free <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/" hash="demo">
              Test the paste lock
            </Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            1. Move typed answers into a paste-locked editor
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Collecting essays inside standard word processors or email attachments makes pasting
            invisible. Running typed homework in{" "}
            <Link
              to="/paste-locked-assignments"
              className="font-medium text-primary hover:underline"
            >
              paste-locked assignments
            </Link>{" "}
            blocks keyboard paste shortcuts, right-click menus, and drag-and-drop text insertion on
            both desktop and mobile devices.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Whenever someone tries to paste, the editor displays a warning and logs a flag for the
            teacher—removing the guesswork without locking out ordinary typing.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            2. Review the writing process instead of only the final text
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Even if a student retypes text from another screen, their drafting pattern looks very
            different from someone thinking, pausing, deleting, and revising. With{" "}
            <Link to="/writing-replay" className="font-medium text-primary hover:underline">
              writing replay
            </Link>
            , teachers can inspect typing time, sudden jumps in text, and a playback of revisions
            before grading.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            3. Mix typed responses with handwritten submissions
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            For math derivations, diagrams, or short-answer checkpoints, handwritten pages remain
            one of the simplest checks on understanding. With{" "}
            <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
              handwritten and typed grading
            </Link>
            , students upload camera captures, scans, or multi-page PDFs into the exact same class
            queue as typed essays.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            4. Avoid relying on automatic AI detectors alone
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Many teachers look for an{" "}
            <Link to="/ai-detector-alternative" className="font-medium text-primary hover:underline">
              AI detector alternative
            </Link>{" "}
            after false positives erode trust with students. Treat optional AI checks (available on
            demand on ORBIT and above) as one supporting signal—never as automatic proof of
            misconduct.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Frequently asked questions</h2>
          <div className="mt-6 space-y-6 text-sm leading-6 text-muted-foreground">
            {FAQS.map((faq) => (
              <div key={faq.q}>
                <h3 className="font-semibold text-foreground">{faq.q}</h3>
                <p className="mt-1.5">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </article>
    </PublicLayout>
  );
}
