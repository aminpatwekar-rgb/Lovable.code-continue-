import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Save, ShieldCheck, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  blankQuestion,
  isAutoGraded,
  KIND_LABEL,
  type Difficulty,
  type QuestionDraft,
  type QuestionType,
  type QuizKind,
} from "@/lib/quiz/types";
import { generateQuizQuestions, regenerateQuizQuestion } from "@/lib/quiz/ai.functions";
import {
  getQuizReviewAttempt,
  getQuizReviewAttempts,
  grantQuizRetry,
  type QuizReviewAttemptDetail,
} from "@/lib/quiz/review.functions";
import { percent } from "@/lib/quiz/types";
import { QuestionEditor } from "@/components/quiz/QuestionEditor";
import { AiGeneratorPanel, type GenerationOptions } from "@/components/quiz/AiGeneratorPanel";
import type { MaterialAttachment } from "@/lib/quiz/attachments";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId/edit")({
  head: () => ({
    meta: [
      { title: "Quiz builder — ONYX" },
      { name: "description", content: "Build and publish quizzes in ONYX." },
      { property: "og:title", content: "Quiz builder — ONYX" },
      { property: "og:description", content: "Build and publish quizzes in ONYX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Page,
});

type Settings = {
  title: string;
  description: string;
  kind: QuizKind;
  time_limit_minutes: number | null;
  max_attempts: number;
  passing_marks: number;
  lockdown_enabled: boolean;
  randomize_questions: boolean;
  randomize_choices: boolean;
  show_results: boolean;
  start_at: string | null;
  end_at: string | null;
};

function toLocalInput(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type ReviewAttemptFn = (args: { data: { attemptId: string } }) => Promise<QuizReviewAttemptDetail>;

function AttemptReview({
  attemptId,
  reviewAttempt,
  onClose,
}: {
  attemptId: string;
  reviewAttempt: ReviewAttemptFn;
  onClose: () => void;
}) {
  const detail = useQuery({
    queryKey: ["quiz-review-attempt", attemptId],
    queryFn: () => reviewAttempt({ data: { attemptId } }),
    staleTime: 15_000,
  });

  return (
    <div className="panel space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Attempt review</p>
          <h3 className="mt-1 text-lg font-semibold">
            {detail.data?.student_name ?? "Student"}
          </h3>
          {detail.data && (
            <p className="text-sm text-muted-foreground">
              Attempt {detail.data.attempt.attempt_no} ·{" "}
              {detail.data.attempt.score != null && detail.data.attempt.max_score != null
                ? `${detail.data.attempt.score}/${detail.data.attempt.max_score} · ${percent(
                    detail.data.attempt.score,
                    detail.data.attempt.max_score,
                  )}%`
                : "Not graded"}
            </p>
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close attempt review">
          <X className="size-4" />
        </Button>
      </div>

      {detail.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : detail.isError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Could not load this student's answers. {(detail.error as Error).message}
        </div>
      ) : (
        <div className="space-y-3">
          {detail.data?.answers.map((answer) => (
            <div key={answer.question_id} className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Question {answer.position + 1} · {answer.type.replace("_", " ")}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {answer.awarded_points != null
                    ? `${answer.awarded_points}/${answer.points}`
                    : `—/${answer.points}`}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm font-medium">{answer.prompt}</p>

              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Student's answer
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {answer.response.length ? answer.response.join(", ") : "No answer"}
                  </p>
                </div>
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Correct answer
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {answer.correct.length ? answer.correct.join(", ") : "No answer key"}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <Badge
                  variant={
                    answer.is_correct === true
                      ? "default"
                      : answer.is_correct === false
                        ? "destructive"
                        : "outline"
                  }
                >
                  {answer.is_correct === true
                    ? "Correct"
                    : answer.is_correct === false
                      ? "Incorrect"
                      : answer.id
                        ? "Needs manual grading"
                        : "Unanswered"}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Page() {
  const { quizId } = Route.useParams();
  const { user, role } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const generate = useServerFn(generateQuizQuestions);
  const regenerate = useServerFn(regenerateQuizQuestion);
  const reviewAttempts = useServerFn(getQuizReviewAttempts);
  const reviewAttempt = useServerFn(getQuizReviewAttempt);

  const [settings, setSettings] = useState<Settings | null>(null);
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [material, setMaterial] = useState("");
  const [attachments, setAttachments] = useState<MaterialAttachment[]>([]);
  const [regenIndex, setRegenIndex] = useState<number | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [aiGeneratedIds, setAiGeneratedIds] = useState<Set<string>>(() => new Set());
  const [approvedAiIds, setApprovedAiIds] = useState<Set<string>>(() => new Set());

  const pendingAiReviewCount = questions.filter(
    (question) => aiGeneratedIds.has(question.id) && !approvedAiIds.has(question.id),
  ).length;

  function approveAiQuestion(questionId: string) {
    setApprovedAiIds((current) => new Set(current).add(questionId));
    toast.success("AI question approved");
  }

  const quiz = useQuery({
    queryKey: ["quiz-edit", quizId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quizzes")
        .select("*, classes(name)")
        .eq("id", quizId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Quiz not found");
      const { data: qs, error: qErr } = await supabase
        .from("quiz_questions")
        .select("*")
        .eq("quiz_id", quizId)
        .order("position");
      if (qErr) throw qErr;
      return { quiz: data, questions: qs ?? [] };
    },
  });

  useEffect(() => {
    if (!quiz.data || settings) return;
    const q = quiz.data.quiz;
    setSettings({
      title: q.title,
      description: q.description ?? "",
      kind: q.kind as QuizKind,
      time_limit_minutes: q.time_limit_minutes,
      max_attempts: q.max_attempts,
      passing_marks: q.passing_marks,
      lockdown_enabled: q.lockdown_enabled,
      randomize_questions: q.randomize_questions,
      randomize_choices: q.randomize_choices,
      show_results: q.show_results,
      start_at: q.start_at,
      end_at: q.end_at,
    });
    setQuestions(
      quiz.data.questions.map((row) => ({
        id: row.id,
        type: row.type as QuestionType,
        difficulty: row.difficulty as Difficulty,
        prompt: row.prompt,
        options: Array.isArray(row.options) ? (row.options as unknown[]).map(String) : [],
        correct: Array.isArray(row.correct) ? (row.correct as unknown[]).map(String) : [],
        explanation: row.explanation ?? "",
        points: Number(row.points) || 1,
      })),
    );
  }, [quiz.data, settings]);

  const totalMarks = useMemo(
    () => questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0),
    [questions],
  );

  function validateAnswerKeys(items: QuestionDraft[]) {
    for (let i = 0; i < items.length; i += 1) {
      const q = items[i]!;
      if (!q.prompt.trim()) throw new Error("Question " + (i + 1) + " is missing its question text.");
      if (!isAutoGraded(q.type)) continue;
      const correct = q.correct.filter(Boolean);
      if (!correct.length) {
        throw new Error("Question " + (i + 1) + " needs a valid correct answer before the quiz can be saved or published.");
      }
      if (q.type === "multi_select" && correct.length < 2) {
        throw new Error("Question " + (i + 1) + " is Multiple correct and needs at least two correct options.");
      }
      if (
        (q.type === "mcq" || q.type === "multi_select" || q.type === "true_false") &&
        correct.some((answer) => !q.options.includes(answer))
      ) {
        throw new Error("Question " + (i + 1) + " has a correct answer that is not one of its options.");
      }
    }
  }

  const attempts = useQuery({
    queryKey: ["quiz-review-attempts", quizId],
    enabled: Boolean(user),
    queryFn: () => reviewAttempts({ data: { quizId } }),
    staleTime: 15_000,
  });

  const grantRetry = useMutation({
    mutationFn: (studentId: string) => grantQuizRetry({ data: { quizId, studentId } }),
    onSuccess: async (result) => {
      toast.success(
        `Quiz assigned again (attempt ${result.attemptNo}). The student can start it now.`,
      );
      await qc.invalidateQueries({ queryKey: ["quiz-review-attempts", quizId] });
      await qc.invalidateQueries({ queryKey: ["quiz-detail", quizId] });
    },
    onError: (error: Error) =>
      toast.error(error.message || "Could not assign this quiz again."),
  });

  async function persistQuizDraft() {
    if (!settings) throw new Error("Quiz settings are still loading.");
    if (!settings.title.trim()) throw new Error("Quiz title is required.");
    const pending = questions.filter(
      (question) => aiGeneratedIds.has(question.id) && !approvedAiIds.has(question.id),
    );
    if (pending.length) {
      throw new Error(
        `Review and approve all ${pending.length} AI-generated question${pending.length === 1 ? "" : "s"} before saving or publishing.`,
      );
    }
    if (
      settings.start_at &&
      settings.end_at &&
      new Date(settings.start_at).getTime() >= new Date(settings.end_at).getTime()
    ) {
      throw new Error("The closing time must be later than the opening time.");
    }
    validateAnswerKeys(questions);

    const { error } = await supabase
      .from("quizzes")
      .update({
        title: settings.title.trim(),
        description: settings.description.trim() || null,
        kind: settings.kind,
        time_limit_minutes: settings.time_limit_minutes,
        max_attempts: settings.max_attempts,
        passing_marks: settings.passing_marks,
        lockdown_enabled: settings.lockdown_enabled,
        randomize_questions: settings.randomize_questions,
        randomize_choices: settings.randomize_choices,
        show_results: settings.show_results,
        start_at: settings.start_at,
        end_at: settings.end_at,
      })
      .eq("id", quizId);
    if (error) throw error;

    if (removed.length) {
      const { error: delErr } = await supabase.from("quiz_questions").delete().in("id", removed);
      if (delErr) throw delErr;
    }

    const existing = questions.filter((q) => !q.id.startsWith("draft-"));
    const fresh = questions.filter((q) => q.id.startsWith("draft-"));

    for (const q of existing) {
      const { error: upErr } = await supabase
        .from("quiz_questions")
        .update({
          type: q.type,
          difficulty: q.difficulty,
          prompt: q.prompt.trim(),
          options: q.options,
          correct: q.correct,
          explanation: q.explanation.trim() || null,
          points: q.points,
          position: questions.indexOf(q),
        })
        .eq("id", q.id);
      if (upErr) throw upErr;
    }

    if (fresh.length) {
      const { error: insErr } = await supabase.from("quiz_questions").insert(
        fresh.map((q) => ({
          quiz_id: quizId,
          type: q.type,
          difficulty: q.difficulty,
          prompt: q.prompt.trim(),
          options: q.options,
          correct: q.correct,
          explanation: q.explanation.trim() || null,
          points: q.points,
          position: questions.indexOf(q),
        })),
      );
      if (insErr) throw insErr;
    }
  }

  const save = useMutation({
    mutationFn: persistQuizDraft,
    onSuccess: async () => {
      setRemoved([]);
      setAiGeneratedIds(new Set());
      setApprovedAiIds(new Set());
      toast.success("Quiz saved");
      await qc.invalidateQueries({ queryKey: ["quiz-edit", quizId] });
      await qc.invalidateQueries({ queryKey: ["teacher-quizzes"] });
      setSettings(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: async (published: boolean) => {
      // Publishing is also a save action: settings, deadlines, and question edits must reach
      // the database successfully before students can see the quiz.
      if (published) await persistQuizDraft();
      const { error } = await supabase.from("quizzes").update({ published }).eq("id", quizId);
      if (error) throw error;
      return published;
    },
    onSuccess: async (published) => {
      setRemoved([]);
      if (published) {
        setAiGeneratedIds(new Set());
        setApprovedAiIds(new Set());
      }
      toast.success(published ? "Quiz published" : "Quiz unpublished");
      await qc.invalidateQueries({ queryKey: ["quiz-edit", quizId] });
      await qc.invalidateQueries({ queryKey: ["teacher-quizzes"] });
      if (published) setSettings(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const aiGenerate = useMutation({
    mutationFn: async (opts: GenerationOptions) =>
      generate({
        data: {
          classId: quiz.data?.quiz.class_id ?? null,
          material: opts.material,
          attachments: opts.attachments,
          count: opts.count,
          difficulty: opts.difficulty,
          types: opts.types,
          withExplanations: opts.withExplanations,
          topic: opts.topic || undefined,
          avoid: questions.map((q) => q.prompt).filter(Boolean),
        },
      }),
    onSuccess: (res) => {
      const added = res.questions.map((q) => ({
        ...blankQuestion(q.type as QuestionType),
        type: q.type as QuestionType,
        difficulty: q.difficulty as Difficulty,
        prompt: q.prompt,
        options: q.options,
        correct: q.correct,
        explanation: q.explanation,
        points: q.points,
      }));
      setQuestions((prev) => [...prev, ...added]);
      setAiGeneratedIds((current) => new Set([...current, ...added.map((question) => question.id)]));
      setApprovedAiIds((current) => {
        const next = new Set(current);
        for (const question of added) next.delete(question.id);
        return next;
      });
      toast.success(
        `Added ${added.length} question${added.length === 1 ? "" : "s"} — review and approve each one before saving.`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function regenerateAt(index: number) {
    const target = questions[index];
    if (!target) return;
    if (material.trim().length < 40 && !attachments.length) {
      toast.error("Add study material in the AI tab first.");
      return;
    }
    setRegenIndex(index);
    try {
      const res = await regenerate({
        data: {
          classId: quiz.data?.quiz.class_id ?? null,
          material,
          attachments,
          count: 1,
          difficulty: target.difficulty,
          types: [target.type],
          withExplanations: true,
          avoid: questions.map((q) => q.prompt).filter(Boolean),
        },
      });
      const q = res.question;
      setQuestions((prev) =>
        prev.map((item, i) =>
          i === index
            ? {
                ...item,
                type: q.type as QuestionType,
                difficulty: q.difficulty as Difficulty,
                prompt: q.prompt,
                options: q.options,
                correct: q.correct,
                explanation: q.explanation,
                points: q.points,
              }
            : item,
        ),
      );
      setAiGeneratedIds((current) => new Set(current).add(target.id));
      setApprovedAiIds((current) => {
        const next = new Set(current);
        next.delete(target.id);
        return next;
      });
      toast.success("Question regenerated — review and approve it before saving.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not regenerate");
    } finally {
      setRegenIndex(null);
    }
  }

  async function saveToBank(index: number) {
    const q = questions[index];
    if (!q || !user) return;
    if (isAutoGraded(q.type) && q.correct.length === 0) {
      toast.error("Select the correct answer before saving this question to the question bank.");
      return;
    }
    const { error } = await supabase.from("question_bank").insert({
      owner_id: user.id,
      class_id: quiz.data?.quiz.class_id ?? null,
      type: q.type,
      difficulty: q.difficulty,
      prompt: q.prompt.trim(),
      options: q.options,
      correct: q.correct,
      explanation: q.explanation.trim() || null,
      points: q.points,
    });
    if (error) toast.error(error.message);
    else toast.success("Saved to question bank");
  }

  if (quiz.isLoading || !settings) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (quiz.isError) {
    return (
      <div className="panel p-6 text-sm text-destructive">
        Couldn't load this quiz. {(quiz.error as Error).message}
      </div>
    );
  }

  const isOwner = quiz.data!.quiz.teacher_id === user?.id || role === "admin";
  if (!isOwner) {
    return (
      <div className="panel space-y-3 p-10 text-center">
        <h1 className="text-xl font-semibold">Not available</h1>
        <p className="text-sm text-muted-foreground">Only the quiz owner can edit this quiz.</p>
        <Button onClick={() => void navigate({ to: "/quizzes" })}>Back to quizzes</Button>
      </div>
    );
  }

  const published = quiz.data!.quiz.published;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/quizzes">
              <ArrowLeft className="mr-1.5 size-4" /> Quizzes
            </Link>
          </Button>
          <h1 className="truncate text-2xl font-semibold tracking-tight">{settings.title}</h1>
          <p className="text-sm text-muted-foreground">
            {quiz.data!.quiz.classes?.name ?? "Class"} · {questions.length} question
            {questions.length === 1 ? "" : "s"} · {totalMarks} marks
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/quizzes/$quizId" params={{ quizId }}>
              Overview
            </Link>
          </Button>
          <Button
            variant={published ? "ghost" : "secondary"}
            disabled={
              publish.isPending ||
              save.isPending ||
              aiGenerate.isPending ||
              (!published && (questions.length === 0 || pendingAiReviewCount > 0)) ||
              !settings.title.trim()
            }
            onClick={() => publish.mutate(!published)}
          >
            {published ? "Unpublish" : "Publish"}
          </Button>
          <Button
            disabled={save.isPending || !settings.title.trim() || pendingAiReviewCount > 0}
            onClick={() => save.mutate()}
          >
            {save.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Save className="mr-2 size-4" />
            )}
            Save
          </Button>
        </div>
      </header>

      <Tabs defaultValue="questions">
        <TabsList>
          <TabsTrigger value="questions">Questions ({questions.length})</TabsTrigger>
          <TabsTrigger value="attempts">Attempts</TabsTrigger>
          <TabsTrigger value="ai">AI generator</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="questions" className="mt-4 space-y-3">
          {pendingAiReviewCount > 0 && (
            <div className="flex flex-wrap items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {pendingAiReviewCount} AI-generated question{pendingAiReviewCount === 1 ? "" : "s"} need review
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Check each question, options and answer key. Approve it only when you agree it is accurate.
                  ONYX will not save or publish until every AI-generated question is approved.
                </p>
              </div>
            </div>
          )}
          {questions.length === 0 && (
            <div className="panel p-10 text-center">
              <p className="font-medium">No questions yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add one manually or generate a set from your notes in the AI generator tab.
              </p>
            </div>
          )}
          {questions.map((q, i) => (
            <QuestionEditor
              key={q.id}
              index={i}
              question={q}
              regenerating={regenIndex === i}
              {...(aiGeneratedIds.has(q.id) ? {
                aiReviewStatus: approvedAiIds.has(q.id) ? "approved" as const : "needs_review" as const,
              } : {})}
              onApproveAiQuestion={() => approveAiQuestion(q.id)}
              onChange={(next) => {
                setQuestions((prev) => prev.map((x, j) => (j === i ? next : x)));
                if (aiGeneratedIds.has(q.id)) {
                  // Any edit after approval invalidates the approval for this exact version.
                  setApprovedAiIds((current) => {
                    const updated = new Set(current);
                    updated.delete(q.id);
                    return updated;
                  });
                }
              }}
              onDelete={() => {
                if (!q.id.startsWith("draft-")) setRemoved((prev) => [...prev, q.id]);
                setQuestions((prev) => prev.filter((_, j) => j !== i));
                setAiGeneratedIds((current) => {
                  const updated = new Set(current);
                  updated.delete(q.id);
                  return updated;
                });
                setApprovedAiIds((current) => {
                  const updated = new Set(current);
                  updated.delete(q.id);
                  return updated;
                });
              }}
              onMove={(dir) =>
                setQuestions((prev) => {
                  const target = i + dir;
                  if (target < 0 || target >= prev.length) return prev;
                  const next = [...prev];
                  [next[i], next[target]] = [next[target]!, next[i]!];
                  return next;
                })
              }
              onRegenerate={() => void regenerateAt(i)}
              onSaveToBank={() => void saveToBank(i)}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setQuestions((p) => [...p, blankQuestion()])}>
              <Plus className="mr-2 size-4" /> Add question
            </Button>
            <Button variant="outline" asChild>
              <Link to="/question-bank" search={{ quizId }}>
                Add from Question Bank
              </Link>
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="attempts" className="mt-4 space-y-4">
          {attempts.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : attempts.isError ? (
            <div className="panel p-5 text-sm text-destructive">
              Could not load student attempts. {(attempts.error as Error).message}
            </div>
          ) : (
            (() => {
              const rows = attempts.data?.attempts ?? [];
              const names = attempts.data?.names ?? {};
              const studentIds = new Set(rows.map((a) => a.student_id));
              const graded = rows.filter((a) => a.score != null && a.max_score);
              const average = graded.length
                ? Math.round(
                    graded.reduce(
                      (sum, a) => sum + percent(a.score ?? 0, a.max_score ?? 0),
                      0,
                    ) / graded.length,
                  )
                : null;

              return (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="panel p-4">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Students attempted
                      </p>
                      <p className="mt-1 text-xl font-semibold">{studentIds.size}</p>
                    </div>
                    <div className="panel p-4">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Total attempts
                      </p>
                      <p className="mt-1 text-xl font-semibold">{rows.length}</p>
                    </div>
                    <div className="panel p-4">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Average score
                      </p>
                      <p className="mt-1 text-xl font-semibold">
                        {average === null ? "—" : `${average}%`}
                      </p>
                    </div>
                  </div>

                  {rows.length === 0 ? (
                    <div className="panel p-10 text-center">
                      <Users className="mx-auto mb-2 size-6 text-muted-foreground" />
                      <p className="font-medium">No students have attempted this quiz yet.</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Submitted and in-progress attempts will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="panel divide-y divide-border">
                        {(() => {
                          const latestAttemptByStudent = new Map<
                            string,
                            (typeof rows)[number]
                          >();
                          for (const attempt of rows) {
                            const latest = latestAttemptByStudent.get(attempt.student_id);
                            if (!latest || attempt.attempt_no > latest.attempt_no) {
                              latestAttemptByStudent.set(attempt.student_id, attempt);
                            }
                          }

                          return rows.map((a) => {
                            const isLatestAttempt =
                              latestAttemptByStudent.get(a.student_id)?.id === a.id;
                            const studentHasActiveAttempt = rows.some(
                              (attempt) =>
                                attempt.student_id === a.student_id &&
                                attempt.status === "in_progress" &&
                                !attempt.locked_at,
                            );
                            const canAssignAgain =
                              isLatestAttempt &&
                              (a.status !== "in_progress" || Boolean(a.locked_at));

                            return (
                              <div
                                key={a.id}
                                className="flex flex-wrap items-center gap-3 p-4"
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedAttemptId(a.id)}
                                  className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 rounded-md text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  aria-label={`Review ${names[a.student_id] ?? "student"} attempt ${a.attempt_no}`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium">
                                      {names[a.student_id] ?? "Student"}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Attempt {a.attempt_no} ·{" "}
                                      {a.submitted_at
                                        ? new Date(a.submitted_at).toLocaleString()
                                        : "In progress"}
                                    </p>
                                    {a.locked_at && (
                                      <p className="mt-1 text-xs text-destructive">
                                        Locked: {a.lock_reason || "Lockdown"}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 text-sm">
                                    <Badge
                                      variant={a.status === "graded" ? "default" : "outline"}
                                    >
                                      {a.status.replace("_", " ")}
                                    </Badge>
                                    <span className="tabular-nums font-medium">
                                      {a.score != null && a.max_score != null
                                        ? `${a.score}/${a.max_score} · ${percent(
                                            a.score,
                                            a.max_score,
                                          )}%`
                                        : "Not graded"}
                                    </span>
                                  </div>
                                </button>
                                {canAssignAgain && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={grantRetry.isPending || studentHasActiveAttempt}
                                    onClick={() => grantRetry.mutate(a.student_id)}
                                  >
                                    {studentHasActiveAttempt
                                      ? "Attempt in progress"
                                      : grantRetry.isPending
                                        ? "Assigning…"
                                        : "Assign again"}
                                  </Button>
                                )}
                              </div>
                            );
                          });
                        })()}
                      </div>

                      {selectedAttemptId && (
                        <AttemptReview
                          attemptId={selectedAttemptId}
                          reviewAttempt={reviewAttempt}
                          onClose={() => setSelectedAttemptId(null)}
                        />
                      )}
                    </>
                  )}
                </>
              );
            })()
          )}
        </TabsContent>

        <TabsContent value="ai" className="mt-4">
          <div className="panel p-5">
            <AiGeneratorPanel
              busy={aiGenerate.isPending}
              material={material}
              onMaterialChange={setMaterial}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              onGenerate={(opts) => aiGenerate.mutate(opts)}
            />
          </div>
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <div className="panel space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-title">Title</Label>
                <Input
                  id="s-title"
                  value={settings.title}
                  onChange={(e) => setSettings({ ...settings, title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-kind">Type</Label>
                <Select
                  value={settings.kind}
                  onValueChange={(v) => setSettings({ ...settings, kind: v as QuizKind })}
                >
                  <SelectTrigger id="s-kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(KIND_LABEL) as QuizKind[]).map((k) => (
                      <SelectItem key={k} value={k}>
                        {KIND_LABEL[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-desc">Instructions</Label>
              <Textarea
                id="s-desc"
                value={settings.description}
                onChange={(e) => setSettings({ ...settings, description: e.target.value })}
                className="min-h-20"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-time">Time limit (minutes)</Label>
                <Input
                  id="s-time"
                  type="number"
                  min={0}
                  value={settings.time_limit_minutes ?? ""}
                  placeholder="No limit"
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      time_limit_minutes: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-att">Max attempts</Label>
                <Input
                  id="s-att"
                  type="number"
                  min={1}
                  value={settings.max_attempts}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      max_attempts: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-pass">Passing marks</Label>
                <Input
                  id="s-pass"
                  type="number"
                  min={0}
                  value={settings.passing_marks}
                  onChange={(e) =>
                    setSettings({ ...settings, passing_marks: Number(e.target.value) || 0 })
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-start">Opens at</Label>
                <Input
                  id="s-start"
                  type="datetime-local"
                  value={toLocalInput(settings.start_at)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      start_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-end">Closes at</Label>
                <Input
                  id="s-end"
                  type="datetime-local"
                  value={toLocalInput(settings.end_at)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      end_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </div>
            </div>

            <div className="space-y-3">
              {(
                [
                  [
                    "lockdown_enabled",
                    "Lockdown mode",
                    "Warn and lock the attempt if the student leaves the tab.",
                  ],
                  [
                    "randomize_questions",
                    "Shuffle questions",
                    "Each student sees a different order.",
                  ],
                  ["randomize_choices", "Shuffle options", "Randomise answer choices per student."],
                  [
                    "show_results",
                    "Show results",
                    "Let students see their score after submitting.",
                  ],
                ] as const
              ).map(([key, label, hint]) => (
                <div key={key} className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{hint}</p>
                  </div>
                  <Switch
                    checked={settings[key]}
                    onCheckedChange={(v) => setSettings({ ...settings, [key]: v })}
                    aria-label={label}
                  />
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
