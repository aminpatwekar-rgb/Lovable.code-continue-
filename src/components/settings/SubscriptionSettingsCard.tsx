import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck } from "lucide-react";

export function SubscriptionSettingsCard() {
  return (
    <Card className="lift transition-colors duration-200 hover:lift-hover">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>ONYX Subscription</CardTitle>
            <CardDescription>Prepaid plans, 30 days per purchase.</CardDescription>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Secured by Razorpay
          </span>
        </div>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Buy a plan below. Your plan activates once Razorpay confirms the payment, and it does not renew automatically.
        Contact workonyx.support@gmail.com for plan enquiries.
      </CardContent>
    </Card>
  );
}
