import { createFileRoute, Link } from "@tanstack/react-router";
import { PolicyPage, PolicySection } from "@/components/public/PolicyPage";
import { publicHead } from "@/lib/public-head";

export const Route = createFileRoute("/terms")({
  head: () =>
    publicHead(
      "/terms",
      "Terms of Service — ONYX",
      "ONYX account responsibilities, educational content, acceptable use and prepaid plan terms.",
    ),
  component: TermsPage,
});
function TermsPage() {
  return (
    <PolicyPage
      title="Terms of Service"
      intro="These terms describe the conditions for using ONYX, an educational platform operated by Mohammed Amin Akbar Patwekar. By using ONYX, you agree to these terms."
    >
      <PolicySection title="1. Accounts and educational use">
        <p>
          Provide accurate account information and keep your sign-in credentials private. New users
          may select Teacher or Student during onboarding; selecting Teacher locks that account to
          Teacher. This does not grant platform or institution-administrator access.
        </p>
        <p>
          Use ONYX only for activities you are authorized to conduct. Institutions remain
          responsible for required permissions and notices relating to their staff, students and
          educational records. Users under 18 should use ONYX through an authorized institution or
          with appropriate parent or guardian involvement.
        </p>
      </PolicySection>
      <PolicySection title="2. Content and acceptable use">
        <p>
          You retain your rights to content you upload. You authorize ONYX to store, display and
          process it as needed to provide the service to you and authorized class or institution
          members.
        </p>
        <p>
          Do not upload unlawful content, infringe others’ rights, share unauthorized personal
          information, impersonate others, abuse the platform, or attempt to bypass permissions or
          assessment controls.
        </p>
      </PolicySection>
      <PolicySection title="3. Assessments and AI">
        <p>
          Teachers and institutions are responsible for academic decisions and reviewing grades and
          feedback. AI-generated questions and rubrics may be inaccurate and require human review.
          Editor restrictions and quiz controls do not guarantee that cheating is prevented.
        </p>
      </PolicySection>
      <PolicySection title="4. Plans and payments">
        <p>
          SPARK is free. CORE, ORBIT and NEXUS are prepaid plans providing 30 days of access per
          verified purchase. Prices and allowances are shown on the{" "}
          <Link to="/pricing" className="text-primary underline">
            pricing page
          </Link>{" "}
          and at checkout. Payments are processed by Razorpay. APEX requires an individually agreed
          proposal and has no fixed-price online checkout.
        </p>
        <p>
          Paid access begins only after payment verification. Purchasing the same active plan
          extends its expiry; changing plans starts a new 30-day period. Current checkout does not
          automatically renew or debit you. Without a valid active paid subscription, paid
          entitlements fall back to SPARK. Cancellation and refund requests are described in the{" "}
          <Link to="/refund-policy" className="text-primary underline">
            refund information
          </Link>
          .
        </p>
      </PolicySection>
      <PolicySection title="5. Availability and account restrictions">
        <p>
          We work to maintain ONYX but do not promise uninterrupted availability or error-free
          results. Keep copies of important work. We may restrict access for misuse, security
          reasons or legal requirements. Access to institution-managed records also depends on the
          institution’s permissions.
        </p>
        <p>
          Nothing in these terms excludes rights or remedies that cannot be excluded under
          applicable law. Material changes to plans or these terms will be communicated through ONYX
          or another appropriate channel.
        </p>
      </PolicySection>
      <PolicySection title="6. Contact">
        <p>
          Questions about these terms:{" "}
          <a href="mailto:workonyx.support@gmail.com" className="text-primary underline">
            workonyx.support@gmail.com
          </a>
          . Operator: Mohammed Amin Akbar Patwekar.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
