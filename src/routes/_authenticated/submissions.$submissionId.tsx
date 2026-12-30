import { WritingInsights } from "@/components/grading/WritingInsights";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FileUp,
  Loader2,
  ShieldAlert,
  ZoomIn,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfileEmails } from "@/lib/profile-emails";
import { fetchProfileSummaries } from "@/lib/profile-summaries";

import { useAuth } from "@/lib/auth";
import { useViewRole } from "@/lib/viewRole";
import { formatDue, type SubmissionStatus } from "@/lib/assignments";
import { StatusBadge } from "@/components/StatusBadge";
import { SubmissionComments } from "@/components/SubmissionComments";
import { RenderMathText } from "@/components/math/RenderMathText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { FilePreviewDialog, type PreviewableFile } from "@/components/grading/FilePreviewDialog";
import { ProxiedFileImage } from "@/components/grading/useProxiedFileUrl";

function isPhotoFile(file: { mime_type?: string | null; file_name?: string | null }) {
  return Boolean(
    file.mime_type?.startsWith("image/") ||
    /\.(avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i.test(file.file_name ?? ""),
  );
}

export const Route = createFileRoute("/_authenticated/submissions/$submissionId")({
  head: () => ({
    meta: [
      { title: "Review submission — ONYX" },
      { name: "description", content: "Review a student submission, grade it and leave feedback." },
      { property: "og:title", content: "Review submission — ONYX" },
      { property: "og:description", content: "Grade work and leave improvement notes." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReviewSubmission,
});

function ReviewSubmission() {
  const { submissionId } = Route.useParams();
  const { role } = useAuth();
  const { effectiveRole } = useViewRole();
  const qc = useQueryClient();
  const isTeacher = effectiveRole === "teacher" || effectiveRole === "admin";
  const [marks, setMarks] = useState("");
  const [feedback, setFeedback] = useState("");
  const [notes, setNotes] = useState("");
  const [released, setReleased] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);

  const q = useQuery({
    queryKey: ["submission", submissionId],
    queryFn: async () => {
      let subRow: any;
      if (isTeacher) {
        const { data, error } = await supabase
          .from("submissions")
          .select("*, assignments(id, title, max_marks, class_id)")
          .eq("id", submissionId)
          .maybeSingle();
        if (error) throw error;
        subRow = data;
      } else {
        const { data, error } = await supabase.rpc("get_my_submission", {
          _submission_id: submissionId,
        });
        if (error) throw error;
        subRow = data;
      }
      if (!subRow) return null;
      const [summaries, emails] = await Promise.all([
        fetchProfileSummaries([subRow.student_id]),
        fetchProfileEmails([subRow.student_id]),
      ]);
      const fullName = summaries[0]?.full_name;
      const sub = {
        ...subRow,
        profiles: fullName
          ? { full_name: fullName, email: emails.get(subRow.student_id) ?? null }
          : null,
      };

      const { data: files, error: filesError } = await supabase
        .from("submission_files")
        .select("id, storage_path, file_name, mime_type, size_bytes, kind, caption, page_order")
        .eq("submission_id", submissionId)
        .order("page_order", { ascending: true });
      if (filesError) throw filesError;
      const signed = (files ?? []).map((file) => ({ ...file, url: "" }));
      const { data: violations, error: violationsError } = await supabase
        .from("paste_violations")
        .select("id, kind, occurred_at")
        .eq("submission_id", submissionId)
        .order("occurred_at", { ascending: false });
      if (violationsError) throw violationsError;
      return { sub, files: signed, violations: violations ?? [] };
    },
  });

  const navigationAssignmentId = q.data?.sub?.assignments
    ? (q.data.sub.assignments as unknown as { id: string }).id
    : null;
  const navigation = useQuery({
    queryKey: ["assignment-submission-navigation", navigationAssignmentId],
    enabled: isTeacher && Boolean(navigationAssignmentId),
    queryFn: async () => {
      if (!navigationAssignmentId) return [];
      const { data, error } = await supabase
        .from("submissions")
        .select("id, submitted_at")
        .eq("assignment_id", navigationAssignmentId)
        .order("submitted_at", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (hydrated || !q.data) return;
    setMarks(q.data.sub.marks_awarded?.toString() ?? "");
    setFeedback(q.data.sub.teacher_feedback ?? "");
    setNotes(q.data.sub.improvement_notes ?? "");
    setReleased(q.data.sub.grade_released ?? true);
    setHydrated(true);
  }, [q.data, hydrated]);

  const grade = useMutation({
    mutationFn: async (next?: "reviewed" | "returned") => {
      const max = q.data?.sub.assignments
        ? (q.data.sub.assignments as unknown as { max_marks: number }).max_marks
        : 100;
      const value = marks.trim() === "" ? null : Number(marks);
      if (value !== null && (!Number.isFinite(value) || value < 0 || value > max))
        throw new Error(`Marks must be between 0 and ${max}`);
      const { error } = await supabase
        .from("submissions")
        .update({
          marks_awarded: value,
          teacher_feedback: feedback.trim().slice(0, 4000) || null,
          improvement_notes: notes.trim().slice(0, 2000) || null,
          grade_released: released,
          status: next ?? "reviewed",
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submissionId);
      if (error) throw error;
      return next ?? "reviewed";
    },

    onSuccess: (status) => {
      toast.success(status === "returned" ? "Returned to student" : "Feedback saved");
      void qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (!q.data) return <p className="text-muted-foreground">Submission not found.</p>;

  const { sub, files, violations } = q.data;
  const student = sub.profiles as unknown as { full_name: string; email: string } | null;
  const assignment = sub.assignments as unknown as {
    id: string;
    title: string;
    max_marks: number;
  } | null;
  const pages = files.filter((f) => f.kind === "page");
  const inline = files.filter((f) => f.kind === "inline_image");
  const attachments = files.filter((f) => f.kind === "attachment");
  const navigationRows = navigation.data ?? [];
  const currentSubmissionIndex = navigationRows.findIndex((row) => row.id === submissionId);
  const previousSubmission =
    currentSubmissionIndex > 0 ? navigationRows[currentSubmissionIndex - 1] : null;
  const nextSubmission =
    currentSubmissionIndex >= 0 && currentSubmissionIndex < navigationRows.length - 1
      ? navigationRows[currentSubmissionIndex + 1]
      : null;

  function formatFileSize(bytes: number | null) {
    if (!bytes) return "";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="space-y-8">
      {assignment && (
        <Link
          to="/assignments/$assignmentId"
          params={{ assignmentId: assignment.id }}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> {assignment.title}
        </Link>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">
            {student?.full_name ?? "Submission"}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {sub.submitted_at ? `Submitted ${formatDue(sub.submitted_at)}` : "Draft"} ·{" "}
            {sub.mode === "typed" ? "Typed" : "File & Photo Upload"}
          </p>
        </div>
        <StatusBadge status={(sub.is_late ? "late" : sub.status) as SubmissionStatus} />
      </header>

      {isTeacher && currentSubmissionIndex >= 0 && navigationRows.length > 1 && (
        <nav
          aria-label="Submission navigation"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
        >
          <p className="text-sm text-muted-foreground">
            Submission {currentSubmissionIndex + 1} of {navigationRows.length}
          </p>
          <div className="flex gap-2">
            {previousSubmission ? (
              <Button variant="outline" size="sm" asChild>
                <Link
                  to="/submissions/$submissionId"
                  params={{ submissionId: previousSubmission.id }}
                >
                  <ChevronLeft className="mr-1 size-4" /> Previous
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="mr-1 size-4" /> Previous
              </Button>
            )}
            {nextSubmission ? (
              <Button variant="outline" size="sm" asChild>
                <Link to="/submissions/$submissionId" params={{ submissionId: nextSubmission.id }}>
                  Next <ChevronRight className="ml-1 size-4" />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                Next <ChevronRight className="ml-1 size-4" />
              </Button>
            )}
          </div>
        </nav>
      )}

      {sub.paste_violation_count > 0 && (
        <div className="panel border-destructive/40 bg-destructive/5 p-4">
          <p className="flex items-center gap-2 text-sm font-medium text-destructive">
            <ShieldAlert className="size-4" />
            {sub.paste_violation_count} blocked copy/paste attempt
            {sub.paste_violation_count === 1 ? "" : "s"}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {violations.slice(0, 6).map((v) => (
              <li key={v.id}>
                {v.kind} · {formatDue(v.occurred_at)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pages.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Uploaded files & photos</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {pages.map((p, i) => (
              <figure key={p.id} className="panel min-w-0 overflow-hidden p-0">
                {isPhotoFile(p) ? (
                  <button
                    type="button"
                    onClick={() => setPreviewFile(p)}
                    aria-label={`Preview ${p.file_name || `photo ${i + 1}`}`}
                    className="block w-full cursor-zoom-in"
                  >
                    <ProxiedFileImage
                      fileId={p.id}
                      alt={p.file_name || `Photo ${i + 1}`}
                      className="max-h-[70vh] w-full bg-muted/20 object-contain"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPreviewFile(p)}
                    className="flex min-h-32 w-full items-center gap-3 p-4 text-left hover:bg-accent/40"
                  >
                    <FileUp className="size-6 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 break-words text-sm font-medium">
                      {p.file_name}
                    </span>
                    <span className="text-xs font-medium text-primary">Preview</span>
                  </button>
                )}
                <figcaption className="break-words px-3 py-2 text-xs text-muted-foreground">
                  {p.file_name || `File ${i + 1}`}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {attachments.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Attached files</h2>
          <div className="panel divide-y divide-border">
            {attachments.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => setPreviewFile(file)}
                className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-muted/40"
              >
                <FileText className="size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.file_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {file.mime_type || "File"}
                    {file.size_bytes ? ` · ${formatFileSize(file.size_bytes)}` : ""}
                  </p>
                </div>
                <span className="text-xs font-medium text-primary">Preview</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {isTeacher && sub.typed_content && (
        <WritingInsights
          submissionId={sub.id}
          typingStats={(sub as { typing_stats?: unknown }).typing_stats}
        />
      )}

      {sub.typed_content && (
        <section className="panel p-6">
          <h2 className="text-lg font-semibold">Typed answer</h2>
          <RenderMathText text={sub.typed_content} className="mt-3" />
          {inline.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {inline.map((f) => (
                <figure key={f.id}>
                  <button
                    type="button"
                    onClick={() => setPreviewFile({ id: f.id, file_name: f.caption || f.file_name || "Student illustration", mime_type: f.mime_type?.startsWith("image/") ? f.mime_type : "image/jpeg" })}
                    aria-label={`Enlarge ${f.caption || "student illustration"}`}
                    className="group relative block w-full cursor-zoom-in overflow-hidden rounded-md border border-border bg-muted/20"
                  >
                    <ProxiedFileImage
                      fileId={f.id}
                      alt={f.caption || "Student illustration"}
                      className="max-h-80 w-full object-contain"
                    />
                    <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow transition group-hover:bg-primary group-hover:text-primary-foreground">
                      <ZoomIn className="size-3.5" /> Tap to enlarge
                    </span>
                  </button>
                  {f.caption && (
                    <figcaption className="mt-1 text-xs text-muted-foreground">
                      {f.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )}
        </section>
      )}

      <FilePreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />

      {isTeacher ? (
        <section className="panel space-y-4 p-6">
          <h2 className="text-lg font-semibold">Grade &amp; feedback</h2>
          <div className="space-y-1.5">
            <Label htmlFor="marks">Marks (out of {assignment?.max_marks ?? 100})</Label>
            <Input
              id="marks"
              type="number"
              min={0}
              max={assignment?.max_marks ?? 100}
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className="max-w-32"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fb">Feedback</Label>
            <Textarea
              id="fb"
              maxLength={4000}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="min-h-28"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="imp">How to improve</Label>
            <Textarea
              id="imp"
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <label className="flex items-start gap-3 rounded-md border border-border p-3 text-sm">
            <input
              type="checkbox"
              checked={released}
              onChange={(e) => setReleased(e.target.checked)}
              className="mt-0.5 size-4 accent-[var(--primary)]"
            />
            <span>
              Release the grade to the student
              <span className="block text-xs text-muted-foreground">
                When off, marks and feedback stay hidden until you release them.
              </span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => grade.mutate("reviewed")} disabled={grade.isPending}>
              {grade.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Save review
            </Button>
            <Button
              variant="outline"
              onClick={() => grade.mutate("returned")}
              disabled={grade.isPending}
            >
              Return for changes
            </Button>
          </div>
        </section>
      ) : sub.grade_released ? (
        (sub.marks_awarded !== null || sub.teacher_feedback) && (
          <section className="panel border-info/40 bg-info/5 p-6">
            <h2 className="text-lg font-semibold">Your grade</h2>
            {sub.marks_awarded !== null && (
              <p className="mt-2 text-3xl font-semibold">
                {sub.marks_awarded}
                <span className="text-base font-normal text-muted-foreground">
                  {" "}
                  / {assignment?.max_marks ?? 100}
                </span>
              </p>
            )}
            {sub.teacher_feedback && (
              <p className="mt-3 whitespace-pre-wrap leading-7">{sub.teacher_feedback}</p>
            )}
            {sub.improvement_notes && (
              <p className="mt-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">How to improve: </span>
                {sub.improvement_notes}
              </p>
            )}
          </section>
        )
      ) : (
        <section className="panel p-6 text-sm text-muted-foreground">
          Your teacher hasn&apos;t released the grade for this submission yet.
        </section>
      )}

      <SubmissionComments submissionId={submissionId} />
    </div>
  );
}
