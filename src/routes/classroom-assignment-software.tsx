import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import {
  breadcrumbLd,
  jsonLd,
  ORGANIZATION_ID,
  SITE_URL,
  SOFTWARE_LD,
  WEBSITE_ID,
} from "@/lib/seo";

const PAGE_PATH = "/classroom-assignment-software";
const PAGE_TITLE = "Classroom Assignment & Submission Platform — ONYX";
const PAGE_DESCRIPTION =
  "All-in-one classroom assignment software for schools, colleges and coaching centres: paste-lock, writing replay, handwritten PDFs, quizzes and rubrics.";

const GUIDES = [
  {
    to: "/paste-locked-assignments" as const,
    title: "Paste-locked assignments",
    desc: "Block copy, paste, right-click and text drag on desktop and mobile, with attempt flags for teachers.",
  },
  {
    to: "/writing-replay" as const,
    title: "Writing replay",
    desc: "Review typing time, sudden text jumps, and a step-by-step revision playback of typed answers.",
  },
  {
    to: "/handwritten-grading" as const,
    title: "Handwritten & typed grading",
    desc: "Accept camera photos, scans, and multi-page PDFs right beside typed responses with a math keyboard.",
  },
  {
    to: "/online-quiz-maker-for-teachers" as const,
    title: "Online quiz maker",
    desc: "Unlimited manual quizzes, optional AI question drafts, post-grading answer fixes, and proctoring controls.",
  },
  {
    to: "/rubric-grading-software" as const,
    title: "Rubric grading software",
    desc: "Custom rubrics, inline comments, annotations, class analytics, and student progress reports.",
  },
  {
    to: "/ai-detector-alternative" as const,
    title: "AI detector alternative",
    desc: "Replace black-box AI probability scores with transparent drafting evidence and educator judgment.",
  },
  {
    to: "/stop-students-copy-pasting-essays" as const,
    title: "Stop copy-pasting essays (guide)",
    desc: "A practical teacher guide to reducing copy-paste shortcuts without punishing honest students.",
  },
  {
    to: "/coaching-centre-management" as const,
    title: "For coaching centres & tuition classes",
    desc: "Manage batches, homework, attendance, CSV imports, and prepaid INR plans from one workspace.",
  },
];

export const Route = createFileRoute("/classroom-assignment-software")({
  head: () => ({
    ...publicHead(PAGE_PATH, PAGE_TITLE, PAGE_DESCRIPTION),
    scripts: [
      jsonLd(SOFTWARE_LD),
      jsonLd({
        "@context": "https://schema.org",
        "@type": "CollectionPage",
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
          { name: "Classroom Assignment Software", path: PAGE_PATH },
        ]),
      ),
    ],
  }),
  component: ClassroomAssignmentSoftwarePage,
});

function ClassroomAssignmentSoftwarePage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-medium text-primary">Solutions &amp; guides</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Classroom assignment software for schools, colleges and coaching centres
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-7 text-muted-foreground">
          ONYX is a focused assignment management and grading platform for classrooms that need
          honest student submissions, handwritten and typed flexibility, quizzes, attendance, and
          institution controls without bloated enterprise setup.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start free on SPARK <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/pricing">View plans &amp; pricing</Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Explore features and guides</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {GUIDES.map((g) => (
              <div
                key={g.to}
                className="group rounded-xl border border-border p-5 transition-colors hover:border-foreground/40"
              >
                <h3 className="text-base font-semibold text-foreground">
                  <Link
                    to={g.to}
                    className="flex items-center justify-between hover:text-primary"
                  >
                    <span>{g.title}</span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{g.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Designed for teachers, students and institution admins
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            Run a single classroom free on SPARK, scale up with CORE or ORBIT, or roll ONYX out
            across departments with separate teacher and student join links. Learn more{" "}
            <Link to="/about" className="font-medium text-primary hover:underline">
              about ONYX
            </Link>{" "}
            or{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              contact our team
            </Link>{" "}
            for a custom APEX deployment.
          </p>
        </section>
      </div>
    </PublicLayout>
  );
}
