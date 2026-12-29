import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/ai-detector-alternative";
const PAGE_TITLE = "AI Detector Alternative for Schools & Teachers — ONYX";
const PAGE_DESCRIPTION =
  "Move past unreliable AI detector scores. Use paste-locked editors, writing replay and revision history to review how student work was made.";

const FAQS = [
  {
    q: "Why do schools look for an alternative to AI detectors?",
    a: "AI probability detectors analyze surface writing patterns and can mislabel formal, concise, or non-native student essays as AI-written. Teachers want direct evidence of the drafting process instead of an opaque percentage score.",
  },
  {
    q: "How does ONYX approach academic integrity differently?",
    a: "ONYX prevents copy-paste inside the typed editor, logs paste attempts, records typing time and revision history in writing replay, and keeps any AI check strictly manual and on demand (on ORBIT and above).",
  },
  {
    q: "Can honest students benefit from writing replay?",
    a: "Yes. When a student types their answer inside ONYX, their real drafting timeline serves as a fair record of their effort, making it much easier to resolve questions calmly.",
  },
];

export const Route = createFileRoute("/ai-detector-alternative")({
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
          { name: "AI Detector Alternative", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: AiDetectorAlternativePage,
});

function AiDetectorAlternativePage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Academic integrity without guesswork</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          An AI detector alternative built around how work was made
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          AI detectors try to guess after the fact whether a finished paragraph sounds machine-made.
          ONYX gives schools, colleges, and coaching centres a more practical alternative: prevent
          copy-paste during writing, record the drafting process, and keep teachers in control.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start free on SPARK <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/writing-replay">See writing replay</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Process evidence vs. AI probability scores
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            When an automated tool flags an essay with no context, both the teacher and the student
            are stuck arguing about a black-box score. Process-based review focuses on facts you can
            actually inspect:
          </p>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Blocked paste attempts:</strong> See
              if text was pushed into the editor from outside sources via{" "}
              <Link
                to="/paste-locked-assignments"
                className="font-medium text-primary hover:underline"
              >
                paste-locked assignments
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Typing time &amp; jumps:</strong>{" "}
              Review whether an answer grew steadily or appeared in abrupt bursts.
            </li>
            <li>
              <strong className="font-medium text-foreground">Full revision playback:</strong> Watch
              edits and rewrites step by step inside{" "}
              <Link to="/writing-replay" className="font-medium text-primary hover:underline">
                writing replay
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Optional on-demand AI check:</strong>{" "}
              On ORBIT and above, teachers decide when to run an AI check on a specific submission.
              It never runs automatically across a class.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Built for fair classroom conversations
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            ONYX is clear about its limits: no tool can prove with certainty that a student used AI.
            By combining paste restrictions, drafting playback,{" "}
            <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
              handwritten uploads
            </Link>
            , and educator judgment, departments get a fairer workflow than automated pass/fail
            detectors.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Compare plans on the{" "}
            <Link to="/pricing" className="font-medium text-primary hover:underline">
              pricing page
            </Link>{" "}
            or read our guide on{" "}
            <Link
              to="/stop-students-copy-pasting-essays"
              className="font-medium text-primary hover:underline"
            >
              stopping students from copy-pasting essays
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
