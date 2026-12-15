import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public/PublicLayout";
import { PricingTable } from "@/components/public/PricingTable";
import { publicHead } from "@/lib/public-head";

export const Route = createFileRoute("/pricing")({
  head: () =>
    publicHead(
      "/pricing",
      "ONYX Pricing — SPARK, CORE, ORBIT, NEXUS & APEX",
      "Compare ONYX plans: SPARK free, CORE ₹499, ORBIT ₹2,499, NEXUS ₹9,999 per 30 days, and bespoke APEX for institutions.",
    ),
  component: PricingPage,
});
function PricingPage() {
  return (
    <PublicLayout>
      <div className="mb-10 max-w-2xl">
        <p className="text-sm font-medium text-primary">ONYX plans</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">A plan for every classroom.</h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Start with SPARK. Add capacity and assessment tools as your teaching grows.
        </p>
      </div>
      <PricingTable />
    </PublicLayout>
  );
}
