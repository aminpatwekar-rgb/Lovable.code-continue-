import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail, ArrowUpRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, contactPageLd, jsonLd, ORGANIZATION_LD } from "@/lib/seo";

const CONTACT_TITLE = "Support & Institutional Enquiries — ONYX";
const CONTACT_DESCRIPTION =
  "Contact ONYX support and operator Mohammed Amin Akbar Patwekar for account help, Razorpay payments, privacy requests, or APEX school plans.";

export const Route = createFileRoute("/contact")({
  head: () => ({
    ...publicHead("/contact", CONTACT_TITLE, CONTACT_DESCRIPTION),
    scripts: [
      jsonLd(ORGANIZATION_LD),
      jsonLd(contactPageLd(CONTACT_DESCRIPTION)),
      jsonLd(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ]),
      ),
    ],
  }),
  component: ContactPage,
});
function ContactPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">ONYX support</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Contact ONYX</h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          ONYX (Online Network for Yielding Xcellence) is an assignment, quiz, and grading platform
          for schools, colleges, and coaching centres. Teachers use it to collect paste-locked typed
          answers, review writing replay, and grade handwritten uploads in one place. For help with
          your account, a class, a payment, or an institution rollout, email us below.
        </p>
        <div className="mt-10 border-y border-border py-8">
          <h2 className="text-xl font-semibold">Mohammed Amin Akbar Patwekar</h2>
          <p className="mt-2 text-muted-foreground">Operator — ONYX</p>
          <a
            href="mailto:workonyx.support@gmail.com"
            className="mt-5 inline-flex items-center gap-2 break-all text-primary hover:underline"
          >
            <Mail className="size-5 shrink-0" />
            workonyx.support@gmail.com
          </a>
        </div>
        <div className="grid gap-8 py-10 sm:grid-cols-2">
          <section>
            <h2 className="text-lg font-semibold">Account &amp; payment support</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Include your account email and a short description of the problem. For prepaid plan
              payments processed through Razorpay, add your order or payment reference so we can
              look it up. Do not send passwords, one-time codes, or payment credentials.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <a href="mailto:workonyx.support@gmail.com?subject=ONYX%20Support">
                Email support <ArrowUpRight />
              </a>
            </Button>
          </section>
          <section>
            <h2 className="text-lg font-semibold">APEX &amp; institutions</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Institution plans start at ORBIT, and APEX covers larger custom rollouts with
              departments, separate teacher and student join links, and dedicated limits. Tell us
              how many classes and students you expect to run, and we’ll put together a proposal.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <a href="mailto:workonyx.support@gmail.com?subject=ONYX%20APEX%20Enquiry">
                Discuss your institution <ArrowUpRight />
              </a>
            </Button>
          </section>
        </div>
        <section className="border-t border-border py-10">
          <h2 className="text-xl font-semibold">Privacy requests &amp; helpful links</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            For data access, correction, profile photo removal, or account deletion requests, email{" "}
            <a
              href="mailto:workonyx.support@gmail.com?subject=Privacy%20Request"
              className="font-medium text-primary hover:underline"
            >
              support with the subject “Privacy Request”
            </a>{" "}
            and tell us which account or institution is involved.
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground marker:text-primary">
            <li>
              <strong className="font-medium text-foreground">Compare plans:</strong> Review SPARK,
              CORE, ORBIT, and custom APEX options on the{" "}
              <Link to="/pricing" className="text-primary hover:underline">
                ONYX pricing page
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Product overview:</strong> See how the
              paste-locked editor, writing replay, and grading tools work on the{" "}
              <Link to="/" className="text-primary hover:underline">
                ONYX homepage
              </Link>
              .
            </li>
            <li>
              <strong className="font-medium text-foreground">Policies &amp; billing:</strong> Read
              the{" "}
              <Link to="/privacy-policy" className="text-primary hover:underline">
                Privacy Policy
              </Link>
              ,{" "}
              <Link to="/terms" className="text-primary hover:underline">
                Terms of Service
              </Link>
              , and{" "}
              <Link to="/refund-policy" className="text-primary hover:underline">
                Cancellation &amp; Refunds
              </Link>{" "}
              policy before emailing about a plan or data question.
            </li>
          </ul>
        </section>
        <section className="border-t border-border py-10">
          <h2 className="text-xl font-semibold">Quick answers before you email</h2>
          <div className="mt-5 space-y-5 text-sm leading-6 text-muted-foreground">
            <div>
              <h3 className="font-medium text-foreground">
                Do I need to email support to get started?
              </h3>
              <p className="mt-1">
                No. Teachers and students can create an account on the free SPARK plan directly from
                the{" "}
                <Link to="/auth" className="text-primary hover:underline">
                  sign-in and signup page
                </Link>{" "}
                and set up classes right away.
              </p>
            </div>
            <div>
              <h3 className="font-medium text-foreground">
                How do schools and colleges onboard their classes?
              </h3>
              <p className="mt-1">
                Schools, colleges, and coaching centres can use separate join links for teachers and
                students, organize departments and classes, and manage submissions in one workspace.
                Institution plans start at ORBIT, and larger rollouts can request a custom APEX
                setup by email.
              </p>
            </div>
            <div>
              <h3 className="font-medium text-foreground">
                Where can I check billing, cancellation, or refund details?
              </h3>
              <p className="mt-1">
                Paid plans are prepaid and processed through Razorpay. Check the{" "}
                <Link to="/refund-policy" className="text-primary hover:underline">
                  Cancellation &amp; Refunds policy
                </Link>{" "}
                for eligibility details, and include your payment reference if you write in about a
                transaction.
              </p>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
