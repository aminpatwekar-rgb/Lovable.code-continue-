import { useState } from "react";
import { Check, Crown, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { isPaidPlanCode } from "@/lib/billing/prepaid";
import { RazorpayCheckoutButton } from "@/components/settings/RazorpayCheckoutButton";

import { plans, apexDetails, type Plan } from "@/lib/billing/catalogue";

export function BusinessModelPlans() {
  const { role } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<Plan | "apex" | null>(null);
  const activePlan = selectedPlan === "apex" ? null : selectedPlan;
  const activeName = selectedPlan === "apex" ? "APEX" : activePlan?.name;
  const activeDescription =
    selectedPlan === "apex" ? "Institutional White-Label & Custom Engine" : activePlan?.description;
  const activeDetails = selectedPlan === "apex" ? apexDetails : (activePlan?.details ?? []);

  return (
    <div className="space-y-4">
      <Card className="lift">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            ONYX Plans & Pricing
          </CardTitle>
          <CardDescription>
            Simple plans for individual educators, growing teaching teams and institutions.
            Assignments and manual quizzes remain unlimited on every plan.
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => {
          const highlighted = Boolean(plan.featured);
          return (
            <Card key={plan.code} className={highlighted ? "border-primary/50 shadow-md" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {highlighted && <Crown className="size-4 text-primary" />}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <div className="pt-1">
                  {plan.price === 0 ? (
                    <span className="text-2xl font-bold">Free</span>
                  ) : (
                    <span className="text-2xl font-bold">
                      ₹{plan.price?.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="text-sm text-muted-foreground"> / month</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-2 text-sm">
                  {[plan.classes, plan.students, plan.storage, plan.ai, ...plan.features].map(
                    (feature) => (
                      <li key={feature} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{feature}</span>
                      </li>
                    ),
                  )}
                </ul>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setSelectedPlan(plan)}
                >
                  View features
                </Button>
                {role === "admin" ? (
                  <Button variant="outline" className="w-full" disabled>
                    Admin — unlimited access
                  </Button>
                ) : isPaidPlanCode(plan.code) ? (
                  <RazorpayCheckoutButton
                    planCode={plan.code}
                    label={`Buy ${plan.name} · 30 days`}
                  />
                ) : (
                  <Button type="button" variant="outline" className="w-full" disabled>
                    {plan.code === "spark" ? "Free plan" : "Contact us"}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}

        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-lg">APEX</CardTitle>
            <CardDescription>Institutional White-Label & Custom Engine</CardDescription>
            <div className="pt-1">
              <span className="text-2xl font-bold">Custom</span>
              <span className="text-sm text-muted-foreground"> pricing</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="space-y-2">
              {[
                "Institution-wide deployment",
                "Custom branding and domain",
                "Institutional onboarding and oversight",
                "Tailored integrations and support",
                "2,000 AI credits/month default",
              ].map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setSelectedPlan("apex")}
            >
              View features
            </Button>
            <Button asChild variant="outline" className="w-full">
              <a href="mailto:workonyx.support@gmail.com?subject=ONYX%20APEX%20Plan%20Enquiry">
                Contact us
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={selectedPlan !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPlan(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{activeName} — Features in detail</DialogTitle>
            <DialogDescription>{activeDescription}</DialogDescription>
          </DialogHeader>
          {activePlan && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-muted-foreground">Price</p>
                <p className="font-semibold">
                  {activePlan.price === 0
                    ? "Free"
                    : `₹${activePlan.price?.toLocaleString("en-IN")}/month`}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Classes</p>
                <p className="font-semibold">{activePlan.classes}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Students</p>
                <p className="font-semibold">{activePlan.students}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Storage</p>
                <p className="font-semibold">{activePlan.storage}</p>
              </div>
            </div>
          )}
          <div className="space-y-4 py-1">
            {activePlan && (
              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                <p className="font-medium">AI quiz generation</p>
                <p className="text-muted-foreground">
                  {activePlan.ai}. Manual quizzes and assignments remain unlimited.
                </p>
              </div>
            )}
            {activeDetails.map((feature) => (
              <div key={feature.title} className="flex gap-3">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">{feature.title}</p>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={() => setSelectedPlan(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <p className="text-xs text-muted-foreground">
        Payments are processed securely by Razorpay. Each purchase gives 30 days of access and is
        activated only after ONYX verifies the payment with Razorpay.
      </p>
    </div>
  );
}
