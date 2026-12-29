import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/online-quiz-maker-for-teachers";
const PAGE_TITLE = "Online Quiz Maker & AI Quiz Generator — ONYX";
const PAGE_DESCRIPTION =
  "Create unlimited manual quizzes, generate AI quiz questions from study material, fix answers after grading, and use quiz proctoring controls.";

const FAQS = [
  {
    q: "Are manual quizzes unlimited on the free plan?",
    a: "Yes. Every ONYX plan—including the free SPARK plan—supports unlimited manual quizzes and manual questions, plus 10 AI-generated quiz questions per month on SPARK (50 on CORE, 200 on ORBIT).",
  },
  {
    q: "Can teachers fix a quiz answer key after students submit?",
    a: "Yes. Teachers can correct any quiz answer after the fact so student scores update accurately without having to re-run the quiz.",
  },
  {
    q: "Does ONYX include quiz proctoring controls?",
    a: "Yes. Expanded quiz controls and proctoring features are included on ORBIT and institution plans where supported in ONYX.",
  },
];

export const Route = createFileRoute("/online-quiz-maker-for-teachers")({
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
          { name: "Online Quiz Maker", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: OnlineQuizMakerPage,
});

function OnlineQuizMakerPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Quizzes &amp; assessments</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Online quiz maker for schools, colleges and coaching centres
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Build classroom quizzes quickly without paying extra for a separate quiz tool. ONYX pairs
          unlimited manual quizzes and optional AI-assisted question generation with the same class
          roster, grading queue, and progress reports you already use.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Create a free quiz <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/pricing">Compare quiz limits</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Everything needed to run classroom quizzes
          </h2>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Unlimited manual quizzes:</strong>{" "}
              Write your own questions with no plan-based cap on quiz count or manual questions.
            </li>
            <li>
              <strong className="font-medium text-foreground">AI quiz question generation:</strong>{" "}
              Draft questions faster using monthly AI allowances (10/month on SPARK, 50/month on
              CORE, 200/month on ORBIT). Always review generated questions before publishing.
            </li>
            <li>
              <strong className="font-medium text-foreground">Fix answer keys any time:</strong>{" "}
              Spot a typo in a quiz key after grading? Update it once inside ONYX instead of
              recalculating marks by hand.
            </li>
            <li>
              <strong className="font-medium text-foreground">Quiz &amp; proctoring controls:</strong>{" "}
              ORBIT unlocks expanded quiz settings, proctoring features, and analytics alongside{" "}
              <Link
                to="/rubric-grading-software"
                className="font-medium text-primary hover:underline"
              >
                rubric grading
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            One platform for quizzes and assignments
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Run quick MCQ checks right alongside{" "}
            <Link
              to="/paste-locked-assignments"
              className="font-medium text-primary hover:underline"
            >
              paste-locked typed assignments
            </Link>{" "}
            and{" "}
            <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
              handwritten uploads
            </Link>
            . Explore the full platform overview on{" "}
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
