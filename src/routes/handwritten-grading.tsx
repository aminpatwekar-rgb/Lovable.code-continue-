import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/handwritten-grading";
const PAGE_TITLE = "Handwritten & Typed Assignment Grading — ONYX";
const PAGE_DESCRIPTION =
  "Collect handwritten photos, scans and multi-page PDFs alongside typed answers. Zoom, annotate, comment and grade every submission in one queue.";

const FAQS = [
  {
    q: "What file formats can students submit for handwritten work?",
    a: "Students can capture pages directly with their phone or laptop camera, drag in scanned images, or upload multi-page PDFs alongside or instead of typed answers.",
  },
  {
    q: "Can teachers grade handwritten and typed assignments in the same class?",
    a: "Yes. Both submission types arrive in the same ONYX grading queue so you can zoom, rotate, annotate, comment, apply rubrics (on ORBIT and above), and award marks without juggling separate tools.",
  },
  {
    q: "Is there support for math equations in typed answers?",
    a: "Yes. Typed answers include an on-screen math keyboard so students can enter mathematical expressions directly inside the paste-locked editor.",
  },
];

export const Route = createFileRoute("/handwritten-grading")({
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
          { name: "Handwritten Grading", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: HandwrittenGradingPage,
});

function HandwrittenGradingPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Submissions &amp; grading</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Grade handwritten and typed assignments in one place
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Real classrooms rarely fit neatly into one format. ONYX lets students upload photos of
          handwritten pages, scans, or multi-page PDFs right alongside typed responses—so teachers
          can review and mark every submission from a single grading queue.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start free on SPARK <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/pricing">View plans &amp; storage</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Flexible submissions for every subject
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Whether a task calls for worked math derivations on paper or a written explanation typed
            in the browser, students submit in the same class workspace.
          </p>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Camera, scans &amp; PDFs:</strong>{" "}
              Capture pages with a camera, drag in image scans, or upload multi-page PDF files.
            </li>
            <li>
              <strong className="font-medium text-foreground">Built-in review tools:</strong> Zoom
              into fine handwriting, annotate directly, add written comments, and award marks
              without downloading attachments one by one.
            </li>
            <li>
              <strong className="font-medium text-foreground">Typed math keyboard:</strong> Students
              answering online get an on-screen math keyboard inside the{" "}
              <Link
                to="/paste-locked-assignments"
                className="font-medium text-primary hover:underline"
              >
                paste-locked editor
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Rubric grading &amp; quizzes:</strong>{" "}
              Fix quiz answers after grading, return feedback fast, and use custom rubric grading on
              ORBIT and institution plans.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Faster feedback without switching tabs
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Instead of hunting through email attachments, messaging apps, and shared drives, every
            submission stays attached to the student, class, and assignment. For typed responses,{" "}
            <Link to="/writing-replay" className="font-medium text-primary hover:underline">
              writing replay
            </Link>{" "}
            is available inside the same view so you can check how an answer was made before
            releasing grades.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Storage and plans for every class size
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Start free with SPARK (1 class, up to 30 students, 500 MB storage), upgrade to CORE for
            3 classes and 1 GB, or move to ORBIT with 10 GB storage, rubrics, attendance, and
            institution workspaces. See full limits on the{" "}
            <Link to="/pricing" className="font-medium text-primary hover:underline">
              ONYX pricing page
            </Link>{" "}
            or{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              contact us
            </Link>{" "}
            for custom APEX school rollouts.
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
