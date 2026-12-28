import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { OnyxMark } from "@/components/landing/OnyxMark";

export function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:ring-2 focus:ring-ring"
    >
      Skip to main content
    </a>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>ONYX — Online Network for Yielding Xcellence.</span>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/pricing" className="inline-flex min-h-6 items-center py-0.5 hover:text-foreground">
            Pricing
          </Link>
          <Link
            to="/privacy-policy"
            className="inline-flex min-h-6 items-center py-0.5 hover:text-foreground"
          >
            Privacy Policy
          </Link>
          <Link to="/terms" className="inline-flex min-h-6 items-center py-0.5 hover:text-foreground">
            Terms
          </Link>
          <Link
            to="/refund-policy"
            className="inline-flex min-h-6 items-center py-0.5 hover:text-foreground"
          >
            Cancellation &amp; Refunds
          </Link>
          <Link to="/contact" className="inline-flex min-h-6 items-center py-0.5 hover:text-foreground">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SkipToContent />
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <Link to="/" aria-label="ONYX home">
            <OnyxMark className="h-7 w-auto" />
          </Link>
          <nav aria-label="Public navigation" className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/pricing">Pricing</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/auth">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-12 sm:py-16 focus:outline-none">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
