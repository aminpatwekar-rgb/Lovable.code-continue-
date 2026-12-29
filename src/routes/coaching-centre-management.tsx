import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/coaching-centre-management";
const PAGE_TITLE = "Coaching Centre Assignment & Grading Software — ONYX";
const PAGE_DESCRIPTION =
  "Run coaching centres and tuition classes online with assignments, handwritten PDF grading, quizzes, attendance and INR plans starting free.";

const FAQS = [
  {
    q: "Is ONYX suitable for coaching centres and tuition classes?",
    a: "Yes. Independent tutors can start free on SPARK with 1 class and up to 30 students, scale to 3 classes on CORE (₹499 per 30 days), or manage 10 classes with departments, attendance, and bulk CSV import on ORBIT (₹2,499 per 30 days).",
  },
  {
    q: "Can students upload handwritten homework from their phones?",
    a: "Yes. Students can take photos of notebook pages directly with their phone camera, drag in scans, or upload multi-page PDFs so faculty can zoom, annotate, and award marks online.",
  },
  {
    q: "How do teachers and students join a coaching institute workspace?",
    a: "Institution plans starting at ORBIT provide separate join links for teachers and students, plus departments and classes so batch onboarding stays organized.",
  },
];

export const Route = createFileRoute("/coaching-centre-management")({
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
          { name: "Coaching Centre Software", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: CoachingCentrePage,
});

function CoachingCentrePage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">For coaching centres &amp; tuition classes</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Assignment, quiz and grading software for coaching centres
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Running batches over chat groups makes homework, attendance, and test scores hard to
          track. ONYX brings every coaching batch into one clean workspace—with handwritten notebook
          uploads, paste-locked typed tests, quizzes, and simple INR pricing.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start 1 batch free <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/pricing">See INR plans</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Built for daily coaching and tuition workflows
          </h2>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">
                Handwritten homework &amp; math:
              </strong>{" "}
              Students upload multi-page PDFs or phone camera photos in{" "}
              <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
                handwritten grading
              </Link>
              , and typed answers include an on-screen math keyboard.
            </li>
            <li>
              <strong className="font-medium text-foreground">Quizzes &amp; question banks:</strong>{" "}
              Create unlimited manual quizzes on every plan, generate extra practice questions with
              AI, and fix any quiz answer key after grading on{" "}
              <Link
                to="/online-quiz-maker-for-teachers"
                className="font-medium text-primary hover:underline"
              >
                ONYX quizzes
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Honest typed practice:</strong> Block
              copy-paste with{" "}
              <Link
                to="/paste-locked-assignments"
                className="font-medium text-primary hover:underline"
              >
                paste-locked assignments
              </Link>{" "}
              and review drafting steps in{" "}
              <Link to="/writing-replay" className="font-medium text-primary hover:underline">
                writing replay
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">
                Attendance, CSV import &amp; reports:
              </strong>{" "}
              On ORBIT and above, take attendance, import student rosters via CSV, organize
              departments, and share progress reports.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Straightforward prepaid pricing in INR
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Start free on SPARK (1 class, 30 students, 500 MB storage), upgrade to CORE at ₹499 per
            30 days (3 classes, 60 students each, 1 GB), or move to ORBIT at ₹2,499 per 30 days (10
            classes, 100 students each, 10 GB, rubrics, attendance, and institution workspace).
            Larger multi-branch institutes can request a custom APEX proposal on our{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              contact page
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
