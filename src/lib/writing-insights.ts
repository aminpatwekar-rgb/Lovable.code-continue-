import { supabase } from "@/integrations/supabase/client";

/**
 * Writing insights: a typing summary plus periodic snapshots a teacher can replay.
 * Everything here is best-effort and must never block or break saving a student's work, so each call
 * swallows its own errors (the tables may not exist yet on an older database).
 */

// The new table / column are not in the generated types yet, so talk to them untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as { from: (table: string) => any };

/** One change that adds more than this many characters at once is flagged. */
export const JUMP_LIMIT = 150;
const IDLE_GAP_MS = 5000;
const REVISION_MIN_INTERVAL_MS = 30_000;
const REVISION_MIN_DELTA = 60;

export type TypingStats = {
  active_ms: number;
  edits: number;
  max_jump: number;
  chars: number;
};

export const emptyStats = (): TypingStats => ({ active_ms: 0, edits: 0, max_jump: 0, chars: 0 });

export function readStats(raw: unknown): TypingStats {
  const r = (raw ?? {}) as Partial<TypingStats>;
  return {
    active_ms: Number(r.active_ms) || 0,
    edits: Number(r.edits) || 0,
    max_jump: Number(r.max_jump) || 0,
    chars: Number(r.chars) || 0,
  };
}

/** Accumulates how a student types. Only genuine user edits should be passed to `record`. */
export class TypingMeter {
  stats: TypingStats = emptyStats();
  private lastAt = 0;

  load(raw: unknown) {
    this.stats = readStats(raw);
    this.lastAt = 0;
  }

  /** Returns the size of the jump when this change adds a suspicious amount of text at once, else 0. */
  record(prev: string, next: string): number {
    const now = Date.now();
    const delta = next.length - prev.length;
    if (this.lastAt) {
      const gap = now - this.lastAt;
      if (gap < IDLE_GAP_MS) this.stats.active_ms += gap;
    }
    this.lastAt = now;
    this.stats.edits += 1;
    this.stats.chars = next.length;
    if (delta > this.stats.max_jump) this.stats.max_jump = delta;
    return delta > JUMP_LIMIT ? delta : 0;
  }
}

export class RevisionRecorder {
  private lastAt = 0;
  private lastLen = 0;

  async maybeRecord(submissionId: string, studentId: string, content: string, force = false) {
    const now = Date.now();
    const due =
      force ||
      !this.lastAt ||
      now - this.lastAt >= REVISION_MIN_INTERVAL_MS ||
      Math.abs(content.length - this.lastLen) >= REVISION_MIN_DELTA;
    if (!due || !content.trim()) return;
    this.lastAt = now;
    this.lastLen = content.length;
    try {
      await db.from("submission_revisions").insert({
        submission_id: submissionId,
        student_id: studentId,
        content,
        char_count: content.length,
      });
    } catch {
      /* non-blocking */
    }
  }
}

export async function saveTypingStats(submissionId: string, stats: TypingStats) {
  try {
    await db.from("submissions").update({ typing_stats: stats }).eq("id", submissionId);
  } catch {
    /* non-blocking */
  }
}

export type Revision = { id: string; content: string; char_count: number; created_at: string };

export async function fetchRevisions(submissionId: string): Promise<Revision[]> {
  try {
    const { data, error } = await db
      .from("submission_revisions")
      .select("id, content, char_count, created_at")
      .eq("submission_id", submissionId)
      .order("created_at", { ascending: true })
      .limit(400);
    if (error) return [];
    return (data ?? []) as Revision[];
  } catch {
    return [];
  }
}

export type JumpFlag = { index: number; added: number; seconds: number; at: string };

/** Server-side check: text that grew faster than a person can type between two snapshots. */
export function findJumps(revs: Revision[]): JumpFlag[] {
  const out: JumpFlag[] = [];
  for (let i = 1; i < revs.length; i++) {
    const added = revs[i]!.char_count - revs[i - 1]!.char_count;
    const seconds = Math.max(
      1,
      (new Date(revs[i]!.created_at).getTime() - new Date(revs[i - 1]!.created_at).getTime()) /
        1000,
    );
    if (added > 200 && added / seconds > 15)
      out.push({ index: i, added, seconds, at: revs[i]!.created_at });
  }
  return out;
}
