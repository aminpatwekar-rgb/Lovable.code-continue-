import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/rubric-grading-software";
const PAGE_TITLE = "Rubric Grading & Assignment Feedback Software — ONYX";
const PAGE_DESCRIPTION =
  "Grade typed essays and handwritten PDFs with custom rubrics, inline comments, annotations and progress reports inside one grading queue.";

const FAQS = [
  {
    q: "Which ONYX plans include rubric grading?",
    a: "Core submissions, grading, comments, and marks are included on every plan (SPARK, CORE, and ORBIT). Advanced grading and custom rubric grading are included on ORBIT and APEX institution plans.",
  },
  {
    q: "Can I use rubrics for both typed and handwritten assignments?",
    a: "Yes. ONYX keeps typed responses, camera captures, scans, and multi-page PDFs inside the same grading screen so teachers can apply consistent feedback across both formats.",
  },
  {
    q: "Does ONYX support AI-assisted rubric creation?",
    a: "Yes, teachers can optionally use AI rubric generation by providing an assignment description, then review and adjust the criteria before grading.",
  },
];

export const Route = createFileRoute("/rubric-grading-software")({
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
          { name: "Rubric Grading Software", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: RubricGradingPage,
});

function RubricGradingPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Grading &amp; feedback</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Rubric grading software for consistent classroom feedback
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Marking dozens of essays or problem sets gets slow when criteria live in one spreadsheet
          and submissions live in another. ONYX brings custom rubrics, annotations, comments, and
          process review together in one grading workspace.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start free on SPARK <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/pricing">View ORBIT rubric plan</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Why departments use one grading queue
          </h2>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Custom rubric criteria:</strong> Score
              submissions consistently against your own rubric categories on ORBIT and above.
            </li>
            <li>
              <strong className="font-medium text-foreground">Annotations &amp; zoom:</strong>{" "}
              Review fine handwriting on multi-page PDFs and scans inside{" "}
              <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
                handwritten grading
              </Link>
              , add comments, and award marks directly.
            </li>
            <li>
              <strong className="font-medium text-foreground">Integrity context right beside it:</strong>{" "}
              Inspect blocked paste flags and{" "}
              <Link to="/writing-replay" className="font-medium text-primary hover:underline">
                writing replay
              </Link>{" "}
              without leaving the submission view.
            </li>
            <li>
              <strong className="font-medium text-foreground">Analytics &amp; progress reports:</strong>{" "}
              Spot class trends and generate student progress reports once marks are released.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Pair rubrics with quizzes and assignments
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Keep every graded item—from{" "}
            <Link
              to="/online-quiz-maker-for-teachers"
              className="font-medium text-primary hover:underline"
            >
              classroom quizzes
            </Link>{" "}
            to long-form{" "}
            <Link
              to="/paste-locked-assignments"
              className="font-medium text-primary hover:underline"
            >
              paste-locked assignments
            </Link>
            —attached to the same student record. Learn more about the complete{" "}
            <Link
              to="/classroom-assignment-software"
              className="font-medium text-primary hover:underline"
            >
              classroom assignment software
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
