import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public/PublicLayout";
import { PricingTable } from "@/components/public/PricingTable";
import { publicHead } from "@/lib/public-head";

export const Route = createFileRoute("/pricing")({
  head: () =>
    publicHead(
      "/pricing",
      "ONYX Pricing for Schools, Coaching Centres & Colleges",
      "Assignment, quiz and grading software plans: SPARK free, CORE ₹499, ORBIT ₹2,499 per 30 days, and custom APEX for institutions.",
    ),
  component: PricingPage,
});
function PricingPage() {
  return (
    <PublicLayout>
      <div className="mb-10 max-w-2xl">
        <p className="text-sm font-medium text-primary">ONYX plans</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Plans for every class size</h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Start free on SPARK, then move up when you need more classes, students, storage, or
          institution tools.
        </p>
      </div>
      <PricingTable />
    </PublicLayout>
  );
}
