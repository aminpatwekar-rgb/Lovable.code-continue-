import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import {
  breadcrumbLd,
  jsonLd,
  ORGANIZATION_ID,
  ORGANIZATION_LD,
  SITE_URL,
  WEBSITE_ID,
} from "@/lib/seo";

const PAGE_PATH = "/about";
const PAGE_TITLE = "About ONYX — Online Network for Yielding Xcellence";
const PAGE_DESCRIPTION =
  "Learn who operates ONYX (workonyx.org) and how our assignment software helps schools, colleges and coaching centres grade honest student work.";

export const Route = createFileRoute("/about")({
  head: () => ({
    ...publicHead(PAGE_PATH, PAGE_TITLE, PAGE_DESCRIPTION),
    scripts: [
      jsonLd(ORGANIZATION_LD),
      jsonLd({
        "@context": "https://schema.org",
        "@type": "AboutPage",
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
          { name: "About", path: PAGE_PATH },
        ]),
      ),
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Online Network for Yielding Xcellence</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          About ONYX — Assignment software built for honest student work
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          ONYX (official website{" "}
          <Link to="/" className="font-medium text-primary hover:underline">
            workonyx.org
          </Link>
          ) is assignment, quiz, and grading software built for schools, colleges, and coaching
          centres. It helps teachers collect typed and handwritten work in one place while seeing
          how typed answers were actually made.
        </p>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Why we built ONYX</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Grading assignments used to mean reading the final submission and trusting the process.
            Today, easy copy-pasting and instant AI text make it harder for teachers to tell who
            understood the material—and inaccurate AI detectors risk accusing honest students.
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            ONYX focuses on clear, practical classroom workflows instead of hype. It removes simple
            shortcuts, records real drafting evidence, and keeps teachers in charge of the final
            grade.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">What ONYX includes</h2>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <Link
                to="/paste-locked-assignments"
                className="font-medium text-primary hover:underline"
              >
                Paste-locked assignments
              </Link>{" "}
              that block copy, paste, right-click, and drag-and-drop on desktop and mobile.
            </li>
            <li>
              <Link to="/writing-replay" className="font-medium text-primary hover:underline">
                Writing replay
              </Link>{" "}
              with typing time, sudden text jumps, revision playback, and optional on-demand AI
              checks (on ORBIT and above).
            </li>
            <li>
              <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
                Handwritten and typed grading
              </Link>{" "}
              supporting camera captures, scans, multi-page PDFs, an on-screen math keyboard,
              comments, and rubrics.
            </li>
            <li>
              Class management tools including quizzes, announcements, discussions, resources,
              attendance, progress reports, and institution join links for departments and classes.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Who operates ONYX</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            ONYX is operated by{" "}
            <strong className="font-medium text-foreground">Mohammed Amin Akbar Patwekar</strong>.
            If you have questions about an account, a payment, privacy, or rolling out ONYX across a
            school or college, visit the{" "}
            <Link to="/contact" className="font-medium text-primary hover:underline">
              contact page
            </Link>{" "}
            or review our{" "}
            <Link to="/privacy-policy" className="font-medium text-primary hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link to="/terms" className="font-medium text-primary hover:underline">
              Terms of Service
            </Link>
            . You can also watch product walkthroughs on our official{" "}
            <a
              href="https://www.youtube.com/@WorkONYX"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary hover:underline"
            >
              YouTube channel (@WorkONYX)
            </a>
            .
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Start with one class for free</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Teachers and students can start free on the SPARK plan (1 class, up to 30 students) or
            compare CORE, ORBIT, and custom APEX plans for larger schools and coaching centres.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth">
                Start free <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/pricing">Compare plans</Link>
            </Button>
          </div>
        </section>
      </article>
    </PublicLayout>
  );
}
