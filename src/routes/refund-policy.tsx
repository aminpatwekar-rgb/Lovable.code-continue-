import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage, PolicySection } from "@/components/public/PolicyPage";
import { publicHead } from "@/lib/public-head";

export const Route = createFileRoute("/refund-policy")({
  head: () =>
    publicHead(
      "/refund-policy",
      "Cancellation & Refund Information — ONYX",
      "How ONYX prepaid plans expire and how to request help with refunds, duplicate charges and payment issues.",
    ),
  component: RefundPage,
});
function RefundPage() {
  return (
    <PolicyPage
      title="Cancellation & Refunds"
      intro="ONYX paid plans use prepaid 30-day purchases, not automatic recurring billing. Contact the operator for help with payment or refund requests."
    >
      <PolicySection title="1. Stopping renewal">
        <p>
          You can stop renewing by not making another purchase. No automatic renewal cancellation is
          required. Existing paid access lasts until its recorded expiry, after which paid
          entitlements fall back to SPARK. Stopping renewal does not itself issue a refund or delete
          your account.
        </p>
      </PolicySection>
      <PolicySection title="2. Requesting a refund">
        <p>
          Send your request to{" "}
          <a
            href="mailto:workonyx.support@gmail.com?subject=ONYX%20Refund%20Request"
            className="text-primary underline"
          >
            workonyx.support@gmail.com
          </a>{" "}
          with your account email, plan, payment date, payment or order reference, and reason. Never
          send passwords, card details, bank credentials or one-time codes.
        </p>
        <p>
          The operator reviews requests case by case. This page does not guarantee a refund window
          or automatic approval. Your rights under applicable law are unaffected. APEX cancellation
          and refund terms are specified in the individual agreement.
        </p>
      </PolicySection>
      <PolicySection title="3. Duplicate charges or missing access">
        <p>
          If you were charged twice or a successful payment did not activate access, contact support
          with the relevant references before paying again. ONYX will investigate the provider’s
          payment status and your access record. A failed or pending payment does not count as a
          verified purchase.
        </p>
      </PolicySection>
      <PolicySection title="4. Refund processing">
        <p>
          Where a refund is approved, it is processed through the payment provider to the original
          payment method, subject to provider availability. The timing depends on Razorpay and your
          bank; no fixed processing time is promised here. Any resulting change to paid access will
          be communicated with the refund decision.
        </p>
      </PolicySection>
      <PolicySection title="5. Operator contact">
        <p>
          Mohammed Amin Akbar Patwekar — ONYX. Email:{" "}
          <a href="mailto:workonyx.support@gmail.com" className="text-primary underline">
            workonyx.support@gmail.com
          </a>
          .
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
