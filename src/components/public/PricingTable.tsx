import { Link } from "@tanstack/react-router";
import { Check, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plans, catalogueLimits } from "@/lib/billing/catalogue";

export function PricingTable() {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.code}
            className={`flex min-w-0 flex-col rounded-lg border bg-card p-5 text-card-foreground ${plan.featured ? "border-primary ring-1 ring-primary" : "border-border"}`}
          >
            <div className="flex min-h-6 items-center justify-between gap-2">
              <h3 className="font-semibold">{plan.name}</h3>
              {plan.featured && (
                <span className="text-xs font-medium text-primary">For growing teams</span>
              )}
            </div>
            <p className="mt-4 text-3xl font-semibold">₹{plan.price?.toLocaleString("en-IN")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {plan.price === 0 ? "Free, no payment required" : "per 30 days · prepaid"}
            </p>
            <ul className="my-6 space-y-3 text-sm">
              {[
                plan.classes,
                plan.students,
                plan.storage,
                plan.ai,
                ...(plan.code === "core"
                  ? [`${catalogueLimits.core.questionBankTotal} saved question-bank items`]
                  : []),
                ...plan.features,
              ].map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button
              asChild
              variant={plan.featured ? "default" : "outline"}
              className="mt-auto w-full"
            >
              <Link to="/auth" search={{ mode: "signup" }}>
                {plan.price === 0 ? "Start free" : `Get ${plan.name}`}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </article>
        ))}
      </div>
      <div className="mt-6 flex flex-col justify-between gap-5 border-y border-border py-8 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-xl font-semibold">APEX · Bespoke</h3>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Custom capacity, onboarding, branding, and integrations for a whole school or college.
            Scope and pricing are agreed directly.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href="mailto:workonyx.support@gmail.com?subject=ONYX%20APEX%20Plan%20Enquiry">
            Discuss APEX <ArrowRight className="size-4" />
          </a>
        </Button>
      </div>
      <p className="mt-5 text-sm leading-6 text-muted-foreground">
        Unlimited assignments and manual quizzes on every tier. Paid plans are purchased after
        sign-in through Razorpay; each verified purchase gives you 30 days of access, with no
        automatic renewal.{" "}
        <Link to="/refund-policy" className="text-primary underline underline-offset-4">
          Cancellation &amp; refund information
        </Link>
        .
      </p>
    </div>
  );
}
