import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/writing-replay";
const PAGE_TITLE = "Writing Replay for School Assignments — ONYX";
const PAGE_DESCRIPTION =
  "Review how typed student answers came together with writing replay, typing time, revision history and paste flags instead of relying on guesswork.";

const FAQS = [
  {
    q: "What does ONYX writing replay show teachers?",
    a: "Writing replay shows total typing time, sudden jumps in text, blocked paste attempts, and a playback of how a typed answer was drafted and revised inside ONYX.",
  },
  {
    q: "Is writing replay better than an AI detector alone?",
    a: "Process evidence answers a different question than an AI probability score. AI detectors can flag honest student writing, while writing replay lets teachers review the actual drafting steps alongside any optional AI check.",
  },
  {
    q: "Does ONYX automatically run AI detection on every submission?",
    a: "No. On ORBIT and above, teachers decide which specific submissions they want to check and trigger the AI check manually. It never runs in bulk or on its own.",
  },
];

export const Route = createFileRoute("/writing-replay")({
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
      jsonLd(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Writing Replay", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: WritingReplayPage,
});

function WritingReplayPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Process-based assessment</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Writing replay that shows how an answer was typed
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          A final paragraph rarely tells the whole story. ONYX writing replay lets teachers see the
          drafting process behind every typed submission—time spent typing, revisions, sudden jumps
          in text, and blocked paste attempts—before they award marks.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Try ONYX free <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/paste-locked-assignments">See paste-locked editor</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            What you see when you open a submission
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Every typed answer written inside ONYX keeps a lightweight timeline of how it grew from
            blank box to final submission.
          </p>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Revision playback:</strong> Step
              through how the student drafted, deleted, and reworked sentences over time.
            </li>
            <li>
              <strong className="font-medium text-foreground">Typing time &amp; pacing:</strong>{" "}
              Spot whether a long answer was written gradually or assembled in a couple of minutes.
            </li>
            <li>
              <strong className="font-medium text-foreground">Sudden text jumps:</strong> Notice
              unusual bursts where a large block of text appears at once.
            </li>
            <li>
              <strong className="font-medium text-foreground">Paste-attempt history:</strong> Pair
              the timeline with flags from the{" "}
              <Link
                to="/paste-locked-assignments"
                className="font-medium text-primary hover:underline"
              >
                paste-locked editor
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Evidence first, teacher judgment always
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Automated AI detectors frequently produce false positives that put honest students on
            the defensive. Writing replay flips the conversation: it gives students a clear record
            of genuine drafting and gives teachers concrete observations instead of a mysterious
            percentage score.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            When you still want a second look on a specific answer, teachers on ORBIT and above can
            run an on-demand AI check manually—never automatically and never across an entire class
            at once.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Part of one grading workflow</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Writing replay sits right inside the same grading screen where you review{" "}
            <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
              handwritten uploads and PDFs
            </Link>
            , apply rubrics, leave comments, and release marks. Explore class limits and plans on
            the{" "}
            <Link to="/pricing" className="font-medium text-primary hover:underline">
              pricing page
            </Link>{" "}
            or read{" "}
            <Link to="/about" className="font-medium text-primary hover:underline">
              who operates ONYX and how our platform works
            </Link>
            .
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
