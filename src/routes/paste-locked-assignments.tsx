import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, faqLd, jsonLd, ORGANIZATION_ID, SITE_URL, WEBSITE_ID } from "@/lib/seo";

const PAGE_PATH = "/paste-locked-assignments";
const PAGE_TITLE = "Paste-Locked Assignments: Block Copy & Paste — ONYX";
const PAGE_DESCRIPTION =
  "Block copy, paste, right-click and text drag in student assignments, including on phones. Flag every attempt and pair it with writing replay.";

const FAQS = [
  {
    q: "What is a paste-locked assignment?",
    a: "A paste-locked assignment runs inside an editor that blocks copying, pasting, right-clicking, and dragging text from outside sources. Students type their answers directly in the assignment box, and teachers see a record if a paste attempt happens.",
  },
  {
    q: "Does paste-locking work on mobile phones?",
    a: "Yes. ONYX blocks paste actions on both desktop browsers and mobile keyboards, and logs attempts so teachers can review them alongside the rest of the submission.",
  },
  {
    q: "Can a paste-locked editor prove a student did not use AI?",
    a: "No tool can guarantee or prove that on its own. Blocking paste removes the easiest copy-paste shortcut, and combining it with writing replay gives teachers practical evidence about how an answer was produced.",
  },
];

export const Route = createFileRoute("/paste-locked-assignments")({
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
          { name: "Paste-Locked Assignments", path: PAGE_PATH },
        ]),
      ),
      jsonLd(faqLd(FAQS)),
    ],
  }),
  component: PasteLockedAssignmentsPage,
});

function PasteLockedAssignmentsPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">Academic integrity</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Paste-locked assignments that block copy and paste
        </h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          When students complete typed assignments in ONYX, copy, paste, right-click, and text
          dragging are blocked directly inside the editor. Teachers get a clear flag whenever an
          attempt occurs, so they spend less time guessing and more time giving feedback.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">
              Start free on SPARK <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/" hash="demo">
              Try the live paste lock
            </Link>
          </Button>
        </div>

        <section className="mt-12 border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            How the paste-locked editor works
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Ordinary typing, editing, and formatting feel normal for students who write their own
            answers. The restrictions apply only to bringing outside text into the answer box or
            copying prompts out.
          </p>
          <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Shortcut &amp; menu blocking:</strong>{" "}
              Keyboard paste shortcuts, right-click menus, and drag-and-drop text insertion are
              stopped inside the typed editor.
            </li>
            <li>
              <strong className="font-medium text-foreground">Phone &amp; tablet support:</strong>{" "}
              Restrictions work on mobile keyboards as well as laptops and desktops.
            </li>
            <li>
              <strong className="font-medium text-foreground">Attempt warnings and flags:</strong>{" "}
              Any blocked attempt shows an immediate warning to the student and records a flag for
              the teacher to review in the grading queue.
            </li>
            <li>
              <strong className="font-medium text-foreground">On-screen math keyboard:</strong>{" "}
              Students working on math or science answers can insert symbols directly without
              needing to copy them from another site.
            </li>
          </ul>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Why pair paste-locking with writing replay
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Blocking paste stops instant copy-paste submissions, but teachers also want context on
            what happened during the session. Every typed ONYX assignment records typing time,
            sudden text jumps, and a playback of revisions in{" "}
            <Link to="/writing-replay" className="font-medium text-primary hover:underline">
              writing replay
            </Link>
            .
          </p>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Instead of treating a single warning as automatic proof of cheating, you see how the
            work came together and make the final call yourself. Schools and coaching centres on
            ORBIT and above can also run an on-demand AI check on specific submissions they want to
            inspect more closely.
          </p>
        </section>

        <section className="border-t border-border py-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Built for schools, colleges and coaching centres
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            Teachers can mix paste-locked typed questions with{" "}
            <Link to="/handwritten-grading" className="font-medium text-primary hover:underline">
              handwritten uploads and PDFs
            </Link>{" "}
            in the same course, then grade everything from one queue. You can run one class free on
            SPARK (up to 30 students) or compare larger plans on the{" "}
            <Link to="/pricing" className="font-medium text-primary hover:underline">
              ONYX pricing page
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
