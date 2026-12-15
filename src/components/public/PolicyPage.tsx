import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PublicLayout } from "./PublicLayout";

export function PolicyPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">ONYX</p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-5xl">{title}</h1>
        <p className="mt-5 leading-7 text-muted-foreground">{intro}</p>
        <p className="mt-3 text-xs text-muted-foreground">Updated: 14 December 2026</p>
        <div className="mt-10">{children}</div>
        <section className="border-t border-border py-6 text-sm leading-7 text-muted-foreground">
          <h2 className="font-semibold text-foreground">Privacy, hosting and visit statistics</h2>
          <p>
            Our hosting provider sets one strictly necessary cookie. It makes sure every page you
            load comes from the same version of the site. It holds no information about you and
            expires within 7 days.
          </p>
          <p>
            We count basic visit statistics for every visitor: pages visited, time on page, page
            speed and errors. This uses no cookies and doesn’t identify you. We record clicks and
            other actions for every visitor, unless your browser sends a Global Privacy Control
            signal.
          </p>
          <p>
            Statistics also include where visitors came from, country, browser, operating system and
            device type. The analytics uses no cookies, stores nothing on your device, doesn’t keep
            IP addresses and doesn’t identify visitors. Detailed data is kept for 90 days and daily
            summaries for a year. Lovable collects this data for us.{" "}
            <a href="https://lovable.dev/privacy" className="text-primary underline">
              Lovable’s privacy policy
            </a>{" "}
            explains how it handles it.
          </p>
          <p>
            ONYX separately uses account session storage, saved appearance preferences and optional
            Google sign-in; supported AI requests are processed by Google’s Gemini service, and
            Razorpay processes payment information. See our{" "}
            <Link to="/privacy-policy" className="text-primary underline">
              Privacy Policy
            </Link>{" "}
            for account, academic, file and service-provider information.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}

export function PolicySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}
