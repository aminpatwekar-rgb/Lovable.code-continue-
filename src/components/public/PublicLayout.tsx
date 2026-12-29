import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { OnyxMark } from "@/components/landing/OnyxMark";

export function PublicFooter() {
  return (
    <footer className="border-t border-border py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <span>ONYX — Online Network for Yielding Xcellence.</span>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-3">
          <Link to="/paste-locked-assignments" className="hover:text-foreground">
            Paste-Lock
          </Link>
          <Link to="/writing-replay" className="hover:text-foreground">
            Writing Replay
          </Link>
          <Link to="/handwritten-grading" className="hover:text-foreground">
            Handwritten Grading
          </Link>
          <Link to="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
          <Link to="/about" className="hover:text-foreground">
            About
          </Link>
          <Link to="/privacy-policy" className="hover:text-foreground">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <Link to="/refund-policy" className="hover:text-foreground">
            Cancellation &amp; Refunds
          </Link>
          <Link to="/contact" className="hover:text-foreground">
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
      <main className="mx-auto max-w-6xl px-5 py-12 sm:py-16">{children}</main>
      <PublicFooter />
    </div>
  );
}
