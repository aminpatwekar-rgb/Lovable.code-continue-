import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { CheckCircle2, Play, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Slow, colour-shifting aurora behind the hero. Compositor-driven (transform + one filter). */
export function AuroraBackdrop() {
  return (
    <div className="lp-aurora" aria-hidden="true">
      <span className="lp-blob lp-blob--1" />
      <span className="lp-blob lp-blob--2" />
      <span className="lp-blob lp-blob--3" />
      <span className="lp-blob lp-blob--4" />
      <span className="lp-dots" />
    </div>
  );
}

/** Fades + lifts its children in the first time they scroll into view. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  /** Stagger step (each step = 90ms). */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-in={shown}
      style={{ "--rd": delay } as CSSProperties}
      className={cn("lp-reveal", className)}
    >
      {children}
    </div>
  );
}

/** Card with a soft coloured spotlight + glowing edge that follow the pointer. */
export function SpotlightCard({
  hue,
  children,
  className,
}: {
  /** Any CSS colour, used for the glow. */
  hue: string;
  children: ReactNode;
  className?: string;
}) {
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <article
      onPointerMove={onMove}
      style={{ "--lp-hue": hue } as CSSProperties}
      className={cn("panel lift lp-card hover:lift-hover", className)}
    >
      {children}
    </article>
  );
}

/** Cumulative length of a typed answer over time: a steady climb, then one sudden jump. */
const TYPING_PATH =
  "M8 104 C30 102 40 98 60 97 S90 92 110 88 S150 84 170 80 S215 74 240 70 L252 22 C280 21 320 19 352 18";

/** Decorative product mock: a typed answer's writing replay with one flagged jump. Desktop only. */
export function HeroPreview() {
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--tx", String(((e.clientX - r.left) / r.width - 0.5) * 2));
    e.currentTarget.style.setProperty("--ty", String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--tx", "0");
    e.currentTarget.style.setProperty("--ty", "0");
  };

  return (
    <div
      className="lp-stage relative hidden lg:block"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-hidden="true"
    >
      <div className="lp-tilt relative mx-auto w-full max-w-[460px]">
        <div className="lp-rise" style={{ "--rd": 2 } as CSSProperties}>
          <div className="lp-paper">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Physics · Homework 4</span>
              <span>Typed answer · 34 min</span>
            </div>

            <div className="relative mt-6">
              <svg viewBox="0 0 360 120" className="w-full" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient
                    id="lp-ink-grad"
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="360"
                    y2="0"
                  >
                    <stop offset="0" style={{ stopColor: "var(--lp-g1)" }} />
                    <stop offset="0.5" style={{ stopColor: "var(--lp-g2)" }} />
                    <stop offset="1" style={{ stopColor: "var(--lp-g4)" }} />
                  </linearGradient>
                </defs>
                {[30, 66, 102].map((y) => (
                  <line key={y} x1="8" x2="352" y1={y} y2={y} className="stroke-border" />
                ))}
                <path
                  d={TYPING_PATH}
                  pathLength={1}
                  className="lp-stroke"
                  style={{ "--sd": "1000ms" } as CSSProperties}
                />
                <g className="lp-flag">
                  <circle cx="252" cy="22" r="7" className="lp-flag-ring" />
                  <circle cx="252" cy="22" r="4" className="fill-warning" />
                </g>
              </svg>
              <span
                className="lp-flag-tag glass absolute inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                style={{ right: "34%", top: "-6px" }}
              >
                <ShieldAlert className="size-3.5 text-warning" />
                Sudden jump · +212 words
              </span>
            </div>

            <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-foreground">
                <Play className="size-3 fill-current" />
              </span>
              <span className="lp-scrub relative h-1 flex-1 rounded-full bg-muted">
                <span className="lp-scrub-fill absolute inset-0 rounded-full" />
              </span>
              <span>Replay</span>
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="lp-dot" />
              Every revision is saved, so you can see how it was written
            </div>
          </div>
        </div>

        <div className="lp-rise absolute -right-4 -top-12" style={{ "--rd": 4 } as CSSProperties}>
          <div className="lp-float glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs shadow-[var(--shadow-lift)]">
            <span className="grid size-7 place-items-center rounded-lg bg-warning/20 text-warning-foreground">
              <ShieldAlert className="size-4 text-warning" />
            </span>
            <span className="leading-tight">
              <span className="block font-semibold text-foreground">Paste blocked</span>
              <span className="text-muted-foreground">Teacher notified</span>
            </span>
          </div>
        </div>

        <div className="lp-rise absolute -bottom-11 -left-8" style={{ "--rd": 5 } as CSSProperties}>
          <div
            className="lp-float glass flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs shadow-[var(--shadow-lift)]"
            style={{ "--fd": "-2s" } as CSSProperties}
          >
            <svg viewBox="0 0 44 44" className="size-10 -rotate-90" fill="none" aria-hidden="true">
              <circle cx="22" cy="22" r="18" strokeWidth="4" className="stroke-muted" />
              <circle
                cx="22"
                cy="22"
                r="18"
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={1}
                className="lp-score"
              />
            </svg>
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-foreground">18 / 20</span>
              <span className="text-muted-foreground">Reviewed with feedback</span>
            </span>
          </div>
        </div>

        <div className="lp-rise absolute -right-3 bottom-14" style={{ "--rd": 6 } as CSSProperties}>
          <div
            className="lp-float glass flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium shadow-[var(--shadow-lift)]"
            style={{ "--fd": "-4s" } as CSSProperties}
          >
            <CheckCircle2 className="size-4 text-success" />
            Typed or handwritten
          </div>
        </div>
      </div>
    </div>
  );
}
