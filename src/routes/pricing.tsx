import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/public/PublicLayout";
import { PricingTable } from "@/components/public/PricingTable";
import { publicHead } from "@/lib/public-head";
import { breadcrumbLd, jsonLd, SITE_URL, SOFTWARE_LD } from "@/lib/seo";
import { plans } from "@/lib/billing/catalogue";

const PRICING_TITLE = "ONYX Pricing for Schools, Coaching Centres & Colleges";
const PRICING_DESCRIPTION =
  "Assignment, quiz and grading software plans: SPARK free, CORE ₹499, ORBIT ₹2,499 per 30 days, and custom APEX for institutions.";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    ...publicHead("/pricing", PRICING_TITLE, PRICING_DESCRIPTION),
    scripts: [
      jsonLd({
        ...SOFTWARE_LD,
        offers: plans
          .filter((p) => p.price !== null)
          .map((p) => ({
            "@type": "Offer",
            name: `${p.name} Plan`,
            description: p.description,
            price: p.price,
            priceCurrency: "INR",
            url: `${SITE_URL}/pricing`,
          })),
      }),
      jsonLd(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/pricing" },
        ]),
      ),
    ],
  }),
  component: PricingPage,
});
function PricingPage() {
  return (
    <PublicLayout>
      <div className="mb-10 max-w-2xl">
        <p className="text-sm font-medium text-primary">ONYX plans</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Plans for every class size</h1>
        <p className="mt-5 text-lg leading-7 text-muted-foreground">
          Start free on SPARK, then pick a plan based on your class size, student count, storage,
          and institution needs.
        </p>
      </div>
      <PricingTable />
      <section className="mt-14 border-t border-border pt-10">
        <h2 className="text-xl font-semibold tracking-tight">Explore what every plan supports</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Learn how ONYX handles typed assignments, process tracking, and handwritten work across
          schools, colleges, and coaching centres.
        </p>
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5 text-sm">
          <li>
            <Link to="/classroom-assignment-software" className="text-primary hover:underline">
              All solutions &amp; guides
            </Link>
          </li>
          <li>
            <Link to="/paste-locked-assignments" className="text-primary hover:underline">
              Paste-locked assignments
            </Link>
          </li>
          <li>
            <Link to="/writing-replay" className="text-primary hover:underline">
              Writing replay
            </Link>
          </li>
          <li>
            <Link to="/handwritten-grading" className="text-primary hover:underline">
              Handwritten &amp; typed grading
            </Link>
          </li>
          <li>
            <Link to="/online-quiz-maker-for-teachers" className="text-primary hover:underline">
              Online quiz maker
            </Link>
          </li>
          <li>
            <Link to="/rubric-grading-software" className="text-primary hover:underline">
              Rubric grading
            </Link>
          </li>
          <li>
            <Link to="/coaching-centre-management" className="text-primary hover:underline">
              Coaching centres
            </Link>
          </li>
          <li>
            <Link to="/about" className="text-primary hover:underline">
              About ONYX
            </Link>
          </li>
          <li>
            <Link to="/contact" className="text-primary hover:underline">
              Contact for APEX pricing
            </Link>
          </li>
        </ul>
      </section>
    </PublicLayout>
  );
}
