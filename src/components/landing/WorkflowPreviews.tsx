import { Camera, Check, PenLine, ZoomIn, RotateCw, FileCheck2 } from "lucide-react";

function HandwrittenPage({ marked = false }: { marked?: boolean }) {
  return (
    <svg
      viewBox="0 0 240 290"
      role="img"
      aria-label={
        marked
          ? "Illustrated handwritten page with teacher annotations"
          : "Illustrated handwritten assignment page"
      }
      className="h-full w-full rounded-sm bg-background text-foreground"
    >
      {Array.from({ length: 11 }, (_, i) => (
        <line
          key={i}
          x1="18"
          y1={42 + i * 21}
          x2="223"
          y2={42 + i * 21}
          className="stroke-border"
        />
      ))}
      <g fill="currentColor" fontFamily="serif" fontStyle="italic" fontSize="12">
        <text x="26" y="36">
          Motion &amp; energy
        </text>
        <text x="26" y="77">
          v = u + at
        </text>
        <text x="26" y="98">
          s = ut + ½at²
        </text>
        <text x="26" y="140">
          Energy is conserved.
        </text>
        <text x="26" y="224">
          E = ½mv²
        </text>
      </g>
      <path
        d="M45 199 L45 157 M45 199 L172 199 M48 192 Q105 190 161 161"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {marked && (
        <g className="stroke-success" fill="none" strokeWidth="2">
          <path d="M171 75 l5 6 11 -14 M156 134 l5 6 11 -14" />
          <ellipse cx="85" cy="221" rx="47" ry="12" />
        </g>
      )}
    </svg>
  );
}

export function WorkflowPreviews() {
  return (
    <section className="pb-20" aria-labelledby="workflow-heading">
      <div className="mb-8 max-w-2xl">
        <p className="text-sm font-medium text-primary">How it works</p>
        <h2 id="workflow-heading" className="mt-3 text-3xl font-semibold sm:text-4xl">
          Collect pages, grade them, return feedback.
        </h2>
        <p className="mt-3 text-muted-foreground">
          Students upload handwritten pages. You review each submission and release feedback when
          it’s ready.
        </p>
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <figure className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-2 font-medium">
                <PenLine className="size-4 text-primary" />
                Teacher review
              </span>
              <span className="inline-flex gap-3 text-muted-foreground" aria-hidden="true">
                <ZoomIn className="size-4" />
                <RotateCw className="size-4" />
              </span>
            </div>
            <div className="grid min-h-80 grid-cols-[minmax(0,1fr)_105px] gap-3 bg-muted/40 p-5 sm:grid-cols-[minmax(0,1fr)_140px]">
              <div className="mx-auto aspect-[24/29] w-full max-w-52">
                <HandwrittenPage marked />
              </div>
              <div className="space-y-5 text-xs">
                <div>
                  <p className="font-medium">Review</p>
                  <p className="mt-2 text-muted-foreground">Marks &amp; feedback</p>
                </div>
                <div className="border-t border-border pt-4">
                  <p className="font-medium">Rubric criteria</p>
                  <p className="mt-2 text-muted-foreground">Method</p>
                  <p className="mt-2 text-muted-foreground">Accuracy</p>
                </div>
                <div className="flex items-center gap-2 text-success">
                  <FileCheck2 className="size-4 shrink-0" />
                  Ready for feedback
                </div>
              </div>
            </div>
          </div>
          <figcaption className="mt-4 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Review, mark, return.</span> Zoom, rotate
            and annotate pages, with rubric grading on ORBIT and above.{" "}
            <span className="block mt-1 text-xs">
              Illustrative workflow, not a customer screenshot.
            </span>
          </figcaption>
        </figure>
        <figure className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-2 font-medium">
                <Camera className="size-4 text-primary" />
                Student submission
              </span>
              <span className="text-xs text-muted-foreground">Handwritten pages</span>
            </div>
            <div className="flex min-h-80 items-center justify-center gap-4 bg-muted/40 p-5">
              <div className="w-full max-w-52">
                <div className="aspect-[24/29]">
                  <HandwrittenPage />
                </div>
              </div>
              <div className="flex w-16 shrink-0 flex-col gap-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="aspect-[4/5] rounded border border-border bg-background px-2 py-3"
                  >
                    <span className="text-xs text-muted-foreground">{n}</span>
                    <div className="mt-2 space-y-2">
                      <div className="border-b border-border" />
                      <div className="border-b border-border" />
                      <div className="border-b border-border" />
                    </div>
                  </div>
                ))}
                <Check className="mx-auto size-4 text-success" />
              </div>
            </div>
          </div>
          <figcaption className="mt-4 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Every page, in order.</span> Capture
            pages, upload scans or submit a multi-page PDF.{" "}
            <span className="block mt-1 text-xs">
              Illustrative workflow, not a customer screenshot.
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
