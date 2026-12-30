import { RevisionRecorder, TypingMeter, saveTypingStats, JUMP_LIMIT } from "@/lib/writing-insights";
import { emailSubmissionReceived } from "@/lib/notify-email.functions";
import { compressImage, MAX_RAW_BYTES } from "@/lib/image-compression";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Download, FileUp, Loader2, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { fetchProfileSummaries } from "@/lib/profile-summaries";
import { useViewRole } from "@/lib/viewRole";
import { daysLate, formatDue, type SubmissionStatus } from "@/lib/assignments";
import { SPRING_PRESS, getPressProps } from "@/lib/motionPresets";
import { StatusBadge } from "@/components/StatusBadge";
import { AssignmentAttachments } from "@/components/AssignmentAttachments";
import { TypedEditor, type ImageBlock } from "@/components/TypedEditor";
import { FilePreviewDialog, type PreviewableFile } from "@/components/grading/FilePreviewDialog";
import { ProxiedFileImage } from "@/components/grading/useProxiedFileUrl";
import { RenderMathText } from "@/components/math/RenderMathText";
import { AssignmentActions, type AssignmentRow } from "@/components/AssignmentActions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { downloadCsv, toCsv } from "@/lib/csv";
import { Pagination } from "@/components/Pagination";

type DraftBackup = { text: string; at: number };
function readDraftBackup(key: string): DraftBackup | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftBackup;
    return typeof parsed?.text === "string" && typeof parsed?.at === "number" ? parsed : null;
  } catch {
    return null;
  }
}
function writeDraftBackup(key: string, text: string) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ text, at: Date.now() }));
  } catch {
    /* storage full or blocked — server autosave still runs */
  }
}
function clearDraftBackup(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const Route = createFileRoute("/_authenticated/assignments/$assignmentId")({
  head: () => ({
    meta: [
      { title: "Assignment — ONYX" },
      { name: "description", content: "Assignment details, instructions and submission." },
      { property: "og:title", content: "Assignment — ONYX" },
      { property: "og:description", content: "View instructions and submit your work." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AssignmentPage,
});

type Page = {
  id: string;
  storage_path: string;
  file_name: string;
  mime_type?: string | null;
  url: string;
  page_order: number;
};

function isPhotoFile(file: { mime_type?: string | null; file_name?: string | null }) {
  return Boolean(
    file.mime_type?.startsWith("image/") ||
    /\.(avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i.test(file.file_name ?? ""),
  );
}

function AssignmentPage() {
  const { assignmentId } = Route.useParams();
  const { user, role } = useAuth();
  const { effectiveRole } = useViewRole();
  const qc = useQueryClient();
  const isTeacher = effectiveRole === "teacher" || effectiveRole === "admin";
  const submissionsRef = useRef<HTMLDivElement>(null);

  const assignment = useQuery({
    queryKey: ["assignment", assignmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, classes(name)")
        .eq("id", assignmentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (assignment.isLoading) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (assignment.isError)
    return (
      <div className="panel p-6">
        <p className="text-sm text-muted-foreground">We couldn't load this assignment.</p>
        <Button className="mt-3" variant="outline" onClick={() => void assignment.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!assignment.data) return <p className="text-muted-foreground">Assignment not found.</p>;

  const a = assignment.data;
  const late = daysLate(a.due_date);

  if (!isTeacher && (!a.published || a.archived))
    return (
      <div className="panel p-6">
        <p className="text-sm text-muted-foreground">
          This assignment isn't available right now. Your teacher may have unpublished or archived
          it.
        </p>
        <Button asChild className="mt-3" variant="outline">
          <Link to="/assignments" search={{ tab: "upcoming" }}>
            Back to assignments
          </Link>
        </Button>
      </div>
    );

  return (
    <div className="space-y-8">
      <Link
        to="/classes/$classId"
        params={{ classId: a.class_id }}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {(a.classes as { name: string } | null)?.name ?? "Class"}
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border px-2 py-0.5">
            {a.subject || "General"}
          </span>
          <span className="rounded-full border border-border px-2 py-0.5 capitalize">
            {a.priority} priority
          </span>
          <span className="rounded-full border border-border px-2 py-0.5 capitalize">
            {a.submission_type === "handwritten"
              ? "File & Photo Upload"
              : a.submission_type === "typed"
                ? "Typed Answer"
                : "Student’s Choice"}
          </span>
          {!a.published && (
            <span className="rounded-full border border-warning/40 bg-warning/15 px-2 py-0.5">
              Draft
            </span>
          )}
          {a.archived && (
            <span className="rounded-full border border-border px-2 py-0.5">Archived</span>
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-semibold">{a.title}</h1>
          {isTeacher && user && (
            <AssignmentActions
              assignment={a as unknown as AssignmentRow}
              teacherId={user.id}
              onViewSubmissions={() =>
                submissionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            />
          )}
        </div>
        <p className="text-muted-foreground">
          Due {formatDue(a.due_date)} · {a.max_marks} marks
          {late > 0 && (
            <span className="ml-2 font-medium text-destructive">
              Overdue by {late} day{late === 1 ? "" : "s"}
            </span>
          )}
        </p>
      </header>

      <AssignmentAttachments assignmentId={a.id} />

      {a.instructions && (
        <section className="panel p-5">
          <h2 className="text-sm font-semibold text-muted-foreground">Instructions</h2>
          <p className="mt-2 whitespace-pre-wrap leading-7">{a.instructions}</p>
        </section>
      )}

      {isTeacher ? (
        <div ref={submissionsRef}>
          <TeacherView assignmentId={assignmentId} maxMarks={a.max_marks} />
        </div>
      ) : (
        <StudentSubmission
          assignment={{
            id: a.id,
            due_date: a.due_date,
            submission_type: a.submission_type,
            max_marks: a.max_marks,

            allow_images: a.allow_images,
            allow_autocorrect: a.allow_autocorrect,
            allow_voice_typing: a.allow_voice_typing,
          }}
          userId={user!.id}
          onSaved={() => void qc.invalidateQueries()}
        />
      )}
    </div>
  );
}

function TeacherView({ assignmentId, maxMarks }: { assignmentId: string; maxMarks: number }) {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const subs = useQuery({
    queryKey: ["assignment-subs", assignmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("submissions")
        .select(
          "id, status, is_late, marks_awarded, submitted_at, paste_violation_count, student_id",
        )
        .eq("assignment_id", assignmentId)
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      const names = new Map(
        (await fetchProfileSummaries(rows.map((s) => s.student_id))).map((p) => [
          p.id,
          p.full_name,
        ]),
      );
      return rows.map((s) => {
        const fullName = names.get(s.student_id);
        return { ...s, profiles: fullName === undefined ? null : { full_name: fullName } };
      });
    },
  });

  if (subs.isLoading) return <Skeleton className="h-40 w-full rounded-xl" />;

  const rows = subs.data ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);

  const exportGrades = () => {
    const csv = toCsv(
      ["Student", "Submission status", "Submitted at", "Late", "Marks", "Max marks", "Paste flags"],
      rows.map((s) => {
        const p = s.profiles as unknown as { full_name: string } | null;
        return [
          p?.full_name ?? "Student",
          s.status,
          s.submitted_at ?? "",
          s.is_late ? "Yes" : "No",
          s.marks_awarded ?? "",
          maxMarks,
          s.paste_violation_count ?? 0,
        ];
      }),
    );
    downloadCsv(`onyx-${assignmentId}-grades.csv`, csv);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Submissions ({rows.length})</h2>
        <Button variant="outline" onClick={exportGrades} disabled={rows.length === 0}>
          <Download className="mr-1.5 size-4" /> Export grades CSV
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="panel p-6 text-sm text-muted-foreground">Nothing submitted yet.</p>
      ) : (
        <>
          <ul className="panel divide-y divide-border">
            {visible.map((s) => {
              const p = s.profiles as unknown as { full_name: string } | null;
              return (
                <li key={s.id}>
                  <Link
                    to="/submissions/$submissionId"
                    params={{ submissionId: s.id }}
                    className="flex items-center gap-3 p-4 transition-colors hover:bg-accent/40"
                  >
                    <Avatar className="size-9">
                      <AvatarFallback>{(p?.full_name ?? "?").slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p?.full_name ?? "Student"}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.submitted_at ? formatDue(s.submitted_at) : "Draft"}
                        {s.paste_violation_count > 0 && ` · ${s.paste_violation_count} paste flags`}
                      </p>
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {s.marks_awarded == null ? "—" : `${s.marks_awarded}/${maxMarks}`}
                    </span>
                    <StatusBadge status={(s.is_late ? "late" : s.status) as SubmissionStatus} />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            label={`${rows.length} submissions`}
          />
        </>
      )}
    </section>
  );
}

function StudentSubmission({
  assignment,
  userId,
  onSaved,
}: {
  assignment: {
    id: string;
    due_date: string | null;
    submission_type: string;
    max_marks: number;

    allow_images: boolean;
    allow_autocorrect: boolean;
    allow_voice_typing: boolean;
  };
  userId: string;
  onSaved: () => void;
}) {
  const shouldReduceMotion = useReducedMotion();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [blocks, setBlocks] = useState<ImageBlock[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [violations, setViolations] = useState(0);
  // Writing insights (typing summary + snapshots for teacher replay); best-effort, never blocks saving.
  const meter = useRef(new TypingMeter());
  const revisions = useRef(new RevisionRecorder());
  const textRef = useRef("");
  const [uploading, setUploading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [draftSaveState, setDraftSaveState] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const lastSavedSnapshot = useRef<string | null>(null);
  const latestAutosaveSnapshot = useRef("");
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosavePromise = useRef<Promise<void> | null>(null);
  const submissionIdRef = useRef<string | null>(null);
  const draftKey = `onyx:draft:${assignment.id}:${userId}`;
  const unsavedTextRef = useRef<{ text: string; mode: string } | null>(null);
  const ensureSubmissionPromise = useRef<Promise<string> | null>(null);

  const submission = useQuery({
    queryKey: ["my-submission", assignment.id, userId],
    queryFn: async () => {
      const { data: sub, error: submissionError } = await supabase
        .from("submissions")
        .select("*")
        .eq("assignment_id", assignment.id)
        .eq("student_id", userId)
        .maybeSingle();
      if (submissionError) throw submissionError;
      if (!sub) return null;
      const { data: files, error: filesError } = await supabase
        .from("submission_files")
        .select("id, storage_path, file_name, mime_type, page_order, kind, caption")
        .eq("submission_id", sub.id)
        .order("page_order", { ascending: true });
      if (filesError) throw filesError;
      return { sub, files: (files ?? []).map((file) => ({ ...file, url: "" })) };
    },
  });

  const mode: "handwritten" | "typed" =
    assignment.submission_type === "typed"
      ? "typed"
      : assignment.submission_type === "handwritten"
        ? "handwritten"
        : ((submission.data?.sub.mode as "handwritten" | "typed") ?? "handwritten");
  const [choice, setChoice] = useState<"handwritten" | "typed">(mode);
  const activeMode = assignment.submission_type === "either" ? choice : mode;

  useEffect(() => {
    if (hydrated || submission.isLoading || submission.isError) return;
    const backup = readDraftBackup(draftKey);
    if (!submission.data) {
      lastSavedSnapshot.current = JSON.stringify([mode, ""]);
      if (backup?.text.trim()) {
        setText(backup.text);
        toast.info("Restored your unsaved work from this device");
      }
      setHydrated(true);
      return;
    }
    const { sub, files } = submission.data;
    const serverText = sub.typed_content ?? "";
    const serverLocked = ["submitted", "reviewed", "completed", "late"].includes(sub.status ?? "");
    if (
      !serverLocked &&
      backup &&
      backup.text.trim() &&
      backup.text !== serverText &&
      backup.at > new Date(sub.updated_at ?? 0).getTime()
    ) {
      setText(backup.text);
      toast.info("Restored your unsaved work from this device");
    } else {
      setText(serverText);
    }
    lastSavedSnapshot.current = JSON.stringify([sub.mode ?? mode, sub.typed_content ?? ""]);
    setChoice(sub.mode === "typed" ? "typed" : "handwritten");
    setViolations(sub.paste_violation_count ?? 0);
    meter.current.load((sub as { typing_stats?: unknown }).typing_stats);
    setBlocks(
      files
        .filter((f) => f.kind === "inline_image")
        .map((f) => ({ id: f.id, path: f.storage_path, url: f.url, caption: f.caption ?? "" })),
    );
    setPages(files.filter((f) => f.kind === "page") as Page[]);
    setHydrated(true);
  }, [submission.data, submission.isLoading, submission.isError, hydrated, mode]);

  const locked = ["submitted", "reviewed", "completed", "late"].includes(
    submission.data?.sub.status ?? "",
  );

  const draftSnapshot = JSON.stringify([activeMode, text]);
  textRef.current = text;
  latestAutosaveSnapshot.current = draftSnapshot;
  const existingSubmissionId = submission.data?.sub?.id ?? null;

  // Local safety net: every keystroke is mirrored to this device, so a dropped
  // connection, closed tab or crash never loses typed work.
  useEffect(() => {
    if (!hydrated || locked || activeMode !== "typed") return;
    if (draftSnapshot === lastSavedSnapshot.current) {
      unsavedTextRef.current = null;
      return;
    }
    unsavedTextRef.current = { text, mode: activeMode };
    writeDraftBackup(draftKey, text);
  }, [hydrated, locked, activeMode, draftSnapshot, draftKey, text]);

  // Warn before leaving while edits have not reached the server yet.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (
        draftSaveState === "pending" ||
        draftSaveState === "saving" ||
        draftSaveState === "error"
      ) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draftSaveState]);

  // Leaving this page (navigation) saves any last edit instead of dropping it.
  useEffect(() => {
    return () => {
      const pending = unsavedTextRef.current;
      const id = submissionIdRef.current;
      if (!pending || !id) return;
      void supabase
        .from("submissions")
        .update({ typed_content: pending.text, mode: pending.mode })
        .eq("id", id)
        .then(({ error }) => {
          if (!error) clearDraftBackup(draftKey);
        });
    };
  }, [draftKey]);

  const ensureSubmission = useCallback(async () => {
    if (submissionIdRef.current) return submissionIdRef.current;
    if (existingSubmissionId) {
      submissionIdRef.current = existingSubmissionId;
      return existingSubmissionId;
    }
    if (ensureSubmissionPromise.current) return ensureSubmissionPromise.current;

    const createPromise = (async () => {
      const { data, error } = await supabase
        .from("submissions")
        .insert({
          assignment_id: assignment.id,
          student_id: userId,
          status: "in_progress",
          mode: activeMode,
        })
        .select("id")
        .single();
      if (error) throw error;
      submissionIdRef.current = data.id;
      await qc.invalidateQueries({ queryKey: ["my-submission", assignment.id, userId] });
      return data.id;
    })();

    ensureSubmissionPromise.current = createPromise;
    try {
      return await createPromise;
    } finally {
      if (ensureSubmissionPromise.current === createPromise) ensureSubmissionPromise.current = null;
    }
  }, [activeMode, assignment.id, existingSubmissionId, qc, userId]);

  useEffect(() => {
    if (!hydrated || submission.isLoading || submission.isError || locked || activeMode !== "typed")
      return;
    if (draftSnapshot === lastSavedSnapshot.current) return;
    if (!text.trim() && !existingSubmissionId && !submissionIdRef.current) {
      setDraftSaveState("idle");
      return;
    }

    setDraftSaveState("pending");
    const snapshot = draftSnapshot;
    const textToSave = text;
    const modeToSave = activeMode;
    const timer = setTimeout(() => {
      if (autosaveTimer.current === timer) autosaveTimer.current = null;
      const job = (async () => {
        const inFlight = autosavePromise.current;
        if (inFlight) await inFlight.catch(() => undefined);
        if (latestAutosaveSnapshot.current !== snapshot || lastSavedSnapshot.current === snapshot)
          return;

        setDraftSaveState("saving");
        try {
          const submissionId = await ensureSubmission();
          if (latestAutosaveSnapshot.current !== snapshot) return;
          const { error } = await supabase
            .from("submissions")
            .update({ typed_content: textToSave, mode: modeToSave })
            .eq("id", submissionId);
          if (error) throw error;
          void revisions.current.maybeRecord(submissionId, userId, textToSave);
          void saveTypingStats(submissionId, meter.current.stats);
          if (latestAutosaveSnapshot.current === snapshot) {
            lastSavedSnapshot.current = snapshot;
            clearDraftBackup(draftKey);
            setDraftSaveState("saved");
            setLastSavedAt(new Date());
            void qc.invalidateQueries({ queryKey: ["my-submission", assignment.id, userId] });
          }
        } catch {
          if (latestAutosaveSnapshot.current === snapshot) setDraftSaveState("error");
        }
      })();
      autosavePromise.current = job;
      void job.finally(() => {
        if (autosavePromise.current === job) autosavePromise.current = null;
      });
    }, 1000);
    autosaveTimer.current = timer;

    return () => {
      clearTimeout(timer);
      if (autosaveTimer.current === timer) autosaveTimer.current = null;
    };
  }, [
    activeMode,
    assignment.id,
    draftKey,
    draftSnapshot,
    ensureSubmission,
    existingSubmissionId,
    hydrated,
    locked,
    qc,
    submission.isError,
    submission.isLoading,
    text,
    userId,
  ]);

  async function uploadFile(original: File, kind: "page" | "inline_image", order: number) {
    if (original.size > MAX_RAW_BYTES) {
      throw new Error(`${original.name} is too large to process (over 100 MB).`);
    }
    const file = await compressImage(original);
    if (file.size > 50 * 1024 * 1024) {
      throw new Error(`${file.name} is larger than the 50 MB per-file limit.`);
    }
    const quota = await (supabase as any).rpc("assert_storage_available", {
      _additional_bytes: file.size,
    });
    if (quota.error) throw quota.error;
    const submissionId = await ensureSubmission();
    const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "bin";
    const path = `${assignment.id}/${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("submissions").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (error) throw error;
    const { data: row, error: rowErr } = await supabase
      .from("submission_files")
      .insert({
        submission_id: submissionId,
        storage_path: path,
        file_name: file.name.slice(0, 160),
        mime_type: file.type,
        size_bytes: file.size,
        kind,
        page_order: order,
      })
      .select("id")
      .single();
    if (rowErr) {
      // The object upload succeeded but its metadata insert failed. Clean up the
      // object so retries don't leave untracked files consuming storage quota.
      const { error: cleanupError } = await supabase.storage.from("submissions").remove([path]);
      if (cleanupError) {
        console.error("Failed to clean up an orphaned submission upload", cleanupError);
      }
      throw rowErr;
    }
    return {
      id: row.id,
      path,
      url: "",
      file_name: file.name,
      mime_type: file.type,
    };
  }

  async function handlePages(files: FileList | null) {
    if (!files?.length || uploading) return;
    setUploading(true);
    const allowedExtensions = new Set([
      "pdf",
      "doc",
      "docx",
      "ppt",
      "pptx",
      "xls",
      "xlsx",
      "csv",
      "txt",
      "zip",
      "avif",
      "bmp",
      "gif",
      "heic",
      "heif",
      "jpeg",
      "jpg",
      "png",
      "webp",
    ]);
    const failures: string[] = [];
    let uploaded = 0;
    let order = pages.length;

    try {
      for (const file of Array.from(files)) {
        const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
        if (!allowedExtensions.has(extension)) {
          failures.push(`${file.name}: unsupported file type`);
          continue;
        }
        try {
          const result = await uploadFile(file, "page", order);
          const page: Page = {
            id: result.id,
            storage_path: result.path,
            url: result.url,
            file_name: result.file_name,
            mime_type: result.mime_type,
            page_order: order,
          };
          // Keep every successful upload visible even if a later file in the batch fails.
          setPages((current) => [...current, page]);
          order += 1;
          uploaded += 1;
        } catch (error) {
          failures.push(
            `${file.name}: ${error instanceof Error ? error.message : "upload failed"}`,
          );
        }
      }

      if (uploaded) toast.success(`${uploaded} file${uploaded === 1 ? "" : "s"} uploaded`);
      if (failures.length) {
        const preview = failures.slice(0, 3).join("; ");
        toast.error(
          `${failures.length} file${failures.length === 1 ? "" : "s"} could not be uploaded: ${preview}${failures.length > 3 ? "; see each file and retry failed items" : ""}`,
        );
      }
    } finally {
      setUploading(false);
    }
  }

  async function removePage(p: Page) {
    try {
      // Keep the submission metadata/UI intact if storage deletion fails, so the user can retry.
      const { error: storageError } = await supabase.storage
        .from("submissions")
        .remove([p.storage_path]);
      if (storageError) throw storageError;

      const { error: rowError } = await supabase.from("submission_files").delete().eq("id", p.id);
      if (rowError) throw rowError;

      setPages((prev) => prev.filter((x) => x.id !== p.id));
      toast.success("File removed");
      void qc.invalidateQueries({ queryKey: ["my-submission", assignment.id, userId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove this file. Please retry.");
    }
  }

  function handleTextChange(next: string) {
    const prev = textRef.current;
    textRef.current = next;
    const jump = meter.current.record(prev, next);
    setText(next);
    // A big block of text appearing in one change (any route: custom keyboard, assistive tool, etc.).
    if (jump > JUMP_LIMIT) void logViolation(`burst-jump (+${jump} chars)`);
  }

  async function logViolation(kind: string) {
    setViolations((v) => v + 1);
    try {
      const submissionId = await ensureSubmission();
      await supabase
        .from("paste_violations")
        .insert({ submission_id: submissionId, student_id: userId, kind });
      await supabase
        .from("submissions")
        .update({ paste_violation_count: violations + 1 })
        .eq("id", submissionId);
    } catch {
      /* non-blocking */
    }
  }

  const save = useMutation({
    mutationFn: async (submit: boolean) => {
      // Validate first so a failed submit never creates an empty in-progress record.
      if (uploading)
        throw new Error("Wait for file uploads to finish before saving or submitting.");
      if (submit) {
        if (activeMode === "handwritten" && pages.length === 0)
          throw new Error("Upload at least one file or photo before submitting");
        if (activeMode === "typed" && text.trim().length < 10)
          throw new Error("Write your answer before submitting");
      }
      const submissionId = await ensureSubmission();
      const isLate = assignment.due_date ? new Date() > new Date(assignment.due_date) : false;
      const { error } = await supabase
        .from("submissions")
        .update({
          typed_content: activeMode === "typed" ? text : null,
          typed_blocks: blocks.map((b, i) => ({ path: b.path, caption: b.caption, order: i })),
          mode: activeMode,
          paste_violation_count: violations,
          ...(submit
            ? {
                status: isLate ? ("late" as const) : ("submitted" as const),
                is_late: isLate,
                submitted_at: new Date().toISOString(),
              }
            : { status: "in_progress" as const }),
        })
        .eq("id", submissionId);
      if (error) throw error;
      if (activeMode === "typed") {
        void revisions.current.maybeRecord(submissionId, userId, text, true);
        void saveTypingStats(submissionId, meter.current.stats);
      }
      for (const [i, b] of blocks.entries()) {
        const { error: blockError } = await supabase
          .from("submission_files")
          .update({ caption: b.caption, page_order: i })
          .eq("id", b.id);
        if (blockError) throw blockError;
      }
      if (submit) void emailSubmissionReceived({ data: { id: submissionId } }).catch(() => {});
      return submit;
    },
    onSuccess: (submitted) => {
      lastSavedSnapshot.current = JSON.stringify([activeMode, text]);
      clearDraftBackup(draftKey);
      setDraftSaveState("saved");
      setLastSavedAt(new Date());
      toast.success(submitted ? "Submitted" : "Draft saved");
      onSaved();
      void qc.invalidateQueries({ queryKey: ["my-submission"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (submission.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (submission.isError) {
    return (
      <section className="panel p-6">
        <p className="text-sm text-muted-foreground">
          We couldn't load your existing submission. Your work hasn't been changed. Please try again
          before uploading or submitting.
        </p>
        <Button className="mt-3" variant="outline" onClick={() => void submission.refetch()}>
          Try again
        </Button>
      </section>
    );
  }

  const sub = submission.data?.sub;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">Your submission</h2>
          {!locked && activeMode === "typed" && hydrated && (
            <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
              {draftSaveState === "pending"
                ? "Unsaved changes"
                : draftSaveState === "saving"
                  ? "Saving draft…"
                  : draftSaveState === "saved"
                    ? `Draft saved${lastSavedAt ? ` at ${lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`
                    : draftSaveState === "error"
                      ? "Autosave failed — use Save draft to retry"
                      : "Draft saves automatically"}
            </p>
          )}
        </div>
        <StatusBadge
          status={(sub?.is_late ? "late" : (sub?.status ?? "not_started")) as SubmissionStatus}
        />
      </div>

      {sub?.grade_released && (sub.marks_awarded !== null || sub.teacher_feedback) && (
        <div className="panel border-info/40 bg-info/5 p-5">
          <h3 className="text-sm font-semibold">Your grade</h3>
          {sub.marks_awarded !== null && (
            <p className="mt-1 text-3xl font-semibold">
              {sub.marks_awarded}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {assignment.max_marks}
              </span>
            </p>
          )}
          {sub.teacher_feedback && (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{sub.teacher_feedback}</p>
          )}
          {sub.improvement_notes && (
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">How to improve: </span>
              {sub.improvement_notes}
            </p>
          )}
        </div>
      )}
      {sub?.reviewed_at && !sub.grade_released && (
        <p className="panel p-4 text-sm text-muted-foreground">
          Your teacher hasn&apos;t released your grade yet.
        </p>
      )}
      {sub?.status === "returned" && (
        <p className="panel border-warning/40 bg-warning/5 p-4 text-sm">
          Your teacher returned this submission for changes. Update your work, then submit it again
          when ready.
        </p>
      )}

      {locked ? (
        <div className="panel p-6">
          <p className="text-sm text-muted-foreground">
            Submitted {sub?.submitted_at ? formatDue(sub.submitted_at) : ""}. You can no longer edit
            this submission.
          </p>
          {pages.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pages.map((p, i) => (
                <div key={p.id} className="min-w-0 overflow-hidden rounded-lg border border-border">
                  {isPhotoFile(p) ? (
                    <button
                      type="button"
                      onClick={() => setPreviewFile(p)}
                      aria-label={`Preview ${p.file_name || "uploaded photo"}`}
                      className="block w-full"
                    >
                      <ProxiedFileImage
                        fileId={p.id}
                        alt={p.file_name || "Uploaded photo"}
                        className="max-h-96 w-full bg-muted/20 object-contain"
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPreviewFile(p)}
                      className="flex min-h-24 w-full items-center gap-3 p-4 text-left hover:bg-accent/30"
                    >
                      <FileUp className="size-6 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 break-words text-sm font-medium">
                        {p.file_name}
                      </span>
                      <Download className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  )}
                  <p className="break-words px-3 py-2 text-xs text-muted-foreground">
                    {p.file_name || (isPhotoFile(p) ? "Photo " + (i + 1) : "Uploaded file")}
                  </p>
                </div>
              ))}
            </div>
          )}
          {sub?.typed_content && <RenderMathText text={sub.typed_content} className="mt-4" />}
        </div>
      ) : (
        <Tabs value={activeMode} onValueChange={(v) => setChoice(v as "handwritten" | "typed")}>
          {assignment.submission_type === "either" && (
            <TabsList>
              <TabsTrigger value="handwritten">File &amp; Photo Upload</TabsTrigger>
              <TabsTrigger value="typed">Typed</TabsTrigger>
            </TabsList>
          )}

          <TabsContent value="handwritten" className="mt-5 space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handlePages(e.dataTransfer.files);
              }}
              className="panel flex flex-col items-center gap-3 border-dashed p-10 text-center"
            >
              <FileUp className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Upload files or photos of your work. PDF, Word, PowerPoint, Excel, CSV, TXT, ZIP and
                image formats are supported (max 50MB each).
              </p>
              <Button
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 size-4" />
                )}
                Choose files
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.zip"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handlePages(e.target.files);
                  // Allow choosing the same file again after removing it or a failed upload.
                  e.currentTarget.value = "";
                }}
              />
            </div>

            {pages.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {pages.map((p, i) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="panel relative overflow-hidden p-0"
                  >
                    {isPhotoFile(p) ? (
                      <button
                        type="button"
                        onClick={() => setPreviewFile(p)}
                        aria-label={`Preview ${p.file_name || "uploaded photo"}`}
                        className="block w-full"
                      >
                        <ProxiedFileImage
                          fileId={p.id}
                          alt={p.file_name || "Uploaded photo"}
                          className="aspect-[3/4] w-full bg-muted/20 object-contain"
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewFile(p)}
                        className="flex min-h-40 w-full flex-col items-center justify-center gap-3 p-4 text-center hover:bg-accent/30"
                      >
                        <FileUp className="size-8 text-muted-foreground" />
                        <span className="w-full break-words text-sm font-medium">
                          {p.file_name}
                        </span>
                        <span className="text-xs text-muted-foreground">Open file</span>
                      </button>
                    )}
                    <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                      <span className="min-w-0 truncate text-muted-foreground">
                        {isPhotoFile(p) ? "Photo " + (i + 1) : p.file_name}
                      </span>
                      <motion.button
                        type="button"
                        {...getPressProps(shouldReduceMotion, { hoverScale: 1.15, tapScale: 0.9 })}
                        onClick={() => void removePage(p)}
                        className="cursor-pointer"
                        aria-label="Remove uploaded file"
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </motion.button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="typed" className="mt-5">
            <TypedEditor
              value={text}
              onChange={handleTextChange}
              blocks={blocks}
              onBlocksChange={setBlocks}
              allowImages={assignment.allow_images}
              allowAutocorrect={assignment.allow_autocorrect}
              allowVoice={assignment.allow_voice_typing}
              violations={violations}
              onViolation={(k) => void logViolation(k)}
              onUploadImage={async (file) => {
                try {
                  const r = await uploadFile(file, "inline_image", blocks.length);
                  return { id: r.id, path: r.path, url: r.url, caption: "" };
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Upload failed");
                  return null;
                }
              }}
            />
          </TabsContent>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => save.mutate(false)} disabled={save.isPending}>
              Save draft
            </Button>
            <Button onClick={() => save.mutate(true)} disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Submit assignment
            </Button>
          </div>
        </Tabs>
      )}
      <FilePreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />
    </section>
  );
}
