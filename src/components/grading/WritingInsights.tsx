import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Clock,
  Gauge,
  Pause,
  Play,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { RenderMathText } from "@/components/math/RenderMathText";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fetchRevisions, findJumps, readStats } from "@/lib/writing-insights";

function fmtDuration(ms: number) {
  const m = Math.round(ms / 60000);
  if (m < 1) return `${Math.max(1, Math.round(ms / 1000))}s`;
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Teacher-facing view of how a typed answer was written: typing summary, flagged jumps and a replay. */
export function WritingInsights({
  submissionId,
  typingStats,
}: {
  submissionId: string;
  typingStats: unknown;
}) {
  const reduce = useReducedMotion();
  const stats = readStats(typingStats);
  const q = useQuery({
    queryKey: ["revisions", submissionId],
    queryFn: () => fetchRevisions(submissionId),
  });
  const revs = useMemo(() => q.data ?? [], [q.data]);
  const jumps = useMemo(() => findJumps(revs), [revs]);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (revs.length) setIndex(revs.length - 1);
  }, [revs.length]);

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setIndex((i) => {
        if (i >= revs.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 750);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, revs.length]);

  const hasStats = stats.edits > 0;
  if (!hasStats && revs.length === 0) return null;

  const minutes = stats.active_ms / 60000;
  const wpm = minutes > 0.2 ? Math.round(stats.chars / 5 / minutes) : null;
  const suspicious = jumps.length > 0 || stats.max_jump > 150;
  const max = Math.max(1, ...revs.map((r) => r.char_count));
  const jumpIdx = new Set(jumps.map((j) => j.index));
  const current = revs[index];

  const cards = [
    { icon: Clock, label: "Active typing", value: hasStats ? fmtDuration(stats.active_ms) : "—" },
    { icon: Activity, label: "Edits", value: hasStats ? stats.edits.toLocaleString() : "—" },
    {
      icon: Rocket,
      label: "Biggest single jump",
      value: hasStats ? `${stats.max_jump} chars` : "—",
      warn: stats.max_jump > 150,
    },
    { icon: Gauge, label: "Avg speed", value: wpm ? `${wpm} wpm` : "—" },
  ];

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className="panel space-y-5 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="size-4 text-primary" /> How this was written
        </h2>
        <motion.span
          initial={reduce ? false : { scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
            suspicious
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-success/40 bg-success/10 text-success",
          )}
        >
          {suspicious ? <ShieldAlert className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
          {suspicious ? "Large text jump — worth a look" : "Looks naturally typed"}
        </motion.span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c, i) => (
          <motion.div
            key={c.label}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: reduce ? 0 : 0.05 * i,
              type: "spring",
              stiffness: 300,
              damping: 26,
            }}
            className={cn(
              "rounded-xl border border-border bg-muted/30 p-3",
              c.warn && "border-destructive/40 bg-destructive/5",
            )}
          >
            <c.icon className={cn("size-4 text-muted-foreground", c.warn && "text-destructive")} />
            <p className="mt-2 text-lg font-semibold leading-none">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.label}</p>
          </motion.div>
        ))}
      </div>

      {revs.length > 1 && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant={playing ? "default" : "outline"}
              onClick={() => {
                if (!playing && index >= revs.length - 1) setIndex(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? (
                <Pause className="mr-1.5 size-3.5" />
              ) : (
                <Play className="mr-1.5 size-3.5" />
              )}
              {playing ? "Pause" : "Replay"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Snapshot {index + 1} of {revs.length}
              {current &&
                ` · ${fmtTime(current.created_at)} · ${current.char_count.toLocaleString()} chars`}
            </p>
          </div>

          <div
            className="flex h-14 items-end gap-[3px]"
            role="slider"
            aria-label="Replay position"
            aria-valuemin={1}
            aria-valuemax={revs.length}
            aria-valuenow={index + 1}
          >
            {revs.map((r, i) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setIndex(i);
                }}
                title={`${fmtTime(r.created_at)} · ${r.char_count} chars${jumpIdx.has(i) ? " · large jump" : ""}`}
                className="group relative flex h-full min-w-[3px] flex-1 items-end"
              >
                <motion.span
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{
                    delay: reduce ? 0 : Math.min(i * 0.015, 0.6),
                    type: "spring",
                    stiffness: 260,
                    damping: 24,
                  }}
                  style={{ height: `${Math.max(6, (r.char_count / max) * 100)}%`, originY: 1 }}
                  className={cn(
                    "w-full rounded-t-sm transition-colors",
                    jumpIdx.has(i)
                      ? "bg-destructive"
                      : i <= index
                        ? "bg-primary"
                        : "bg-muted-foreground/25 group-hover:bg-muted-foreground/50",
                  )}
                />
              </button>
            ))}
          </div>

          {jumps.length > 0 && (
            <ul className="space-y-1 text-xs text-destructive">
              {jumps.slice(0, 4).map((j) => (
                <li key={j.index}>
                  +{j.added} characters in about {Math.round(j.seconds)}s ({fmtTime(j.at)})
                </li>
              ))}
            </ul>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {current && (
              <motion.div
                key={current.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="max-h-72 overflow-y-auto rounded-xl border border-border bg-background/60 p-4 text-sm"
              >
                <RenderMathText text={current.content} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.section>
  );
}
