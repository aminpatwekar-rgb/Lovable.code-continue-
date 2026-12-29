import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { OnyxMark } from "@/components/landing/OnyxMark";

export function PublicFooter() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-medium text-foreground">ONYX</p>
          <p className="mt-2 leading-6">Online Network for Yielding Xcellence.</p>
        </div>
        <nav aria-label="Features" className="flex flex-col gap-2">
          <p className="font-medium text-foreground">Features</p>
          <Link to="/classroom-assignment-software" className="hover:text-foreground">
            All Solutions
          </Link>
          <Link to="/paste-locked-assignments" className="hover:text-foreground">
            Paste-Locked Assignments
          </Link>
          <Link to="/writing-replay" className="hover:text-foreground">
            Writing Replay
          </Link>
          <Link to="/handwritten-grading" className="hover:text-foreground">
            Handwritten Grading
          </Link>
          <Link to="/online-quiz-maker-for-teachers" className="hover:text-foreground">
            Online Quiz Maker
          </Link>
          <Link to="/rubric-grading-software" className="hover:text-foreground">
            Rubric Grading
          </Link>
        </nav>
        <nav aria-label="Guides" className="flex flex-col gap-2">
          <p className="font-medium text-foreground">Guides</p>
          <Link to="/ai-detector-alternative" className="hover:text-foreground">
            AI Detector Alternative
          </Link>
          <Link to="/stop-students-copy-pasting-essays" className="hover:text-foreground">
            Stop Copy-Pasting Essays
          </Link>
          <Link to="/coaching-centre-management" className="hover:text-foreground">
            Coaching Centre Software
          </Link>
          <Link to="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
        </nav>
        <nav aria-label="Company and policies" className="flex flex-col gap-2">
          <p className="font-medium text-foreground">Company</p>
          <Link to="/about" className="hover:text-foreground">
            About
          </Link>
          <Link to="/contact" className="hover:text-foreground">
            Contact
          </Link>
          <a
            href="https://www.youtube.com/@WorkONYX"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground"
          >
            YouTube
          </a>
          <Link to="/privacy-policy" className="hover:text-foreground">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <Link to="/refund-policy" className="hover:text-foreground">
            Cancellation &amp; Refunds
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
