import { createFileRoute } from "@tanstack/react-router";
import { Mail, ArrowUpRight } from "lucide-react";
import { PublicLayout } from "@/components/public/PublicLayout";
import { Button } from "@/components/ui/button";
import { publicHead } from "@/lib/public-head";

export const Route = createFileRoute("/contact")({
  head: () =>
    publicHead(
      "/contact",
      "Contact ONYX — Support & Institutional Enquiries",
      "Contact ONYX operator Mohammed Amin Akbar Patwekar for account, payment, privacy or APEX institution enquiries.",
    ),
  component: ContactPage,
});
function ContactPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">ONYX support</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Contact ONYX</h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          For help with your account, a class, a payment, or an institution rollout, email us below.
        </p>
        <div className="mt-10 border-y border-border py-8">
          <h2 className="text-xl font-semibold">Mohammed Amin Akbar Patwekar</h2>
          <p className="mt-2 text-muted-foreground">Operator — ONYX</p>
          <a
            href="mailto:workonyx.support@gmail.com"
            className="mt-5 inline-flex items-center gap-2 break-all text-primary"
          >
            <Mail className="size-5 shrink-0" />
            workonyx.support@gmail.com
          </a>
        </div>
        <div className="grid gap-8 py-10 sm:grid-cols-2">
          <section>
            <h2 className="text-lg font-semibold">Account &amp; payment support</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Include your account email and a description of the issue. For payments, include the
              order or payment reference. Do not send passwords or payment credentials.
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
              Tell us how many classes and students you expect to run and what you need set up, and
              we’ll put together a custom proposal.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <a href="mailto:workonyx.support@gmail.com?subject=ONYX%20APEX%20Enquiry">
                Discuss your institution <ArrowUpRight />
              </a>
            </Button>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}
