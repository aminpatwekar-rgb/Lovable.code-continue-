import { InstitutionAdminNotice } from "@/components/institution/InstitutionAdminNotice";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Archive, CalendarPlus, CheckSquare, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useViewRole } from "@/lib/viewRole";
import { bucketOf, daysLate, formatDue, type SubmissionStatus } from "@/lib/assignments";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type AssignmentTab = "all" | "upcoming" | "overdue" | "done" | "review";

const VALID: AssignmentTab[] = ["all", "upcoming", "overdue", "done", "review"];

/** PostgREST `or` filter: assignments I created, or that sit in a class I teach (owner or co-teacher). */
async function teacherAssignmentFilter(userId: string): Promise<string> {
  const [owned, co] = await Promise.all([
    supabase.from("classes").select("id").eq("teacher_id", userId),
    supabase
      .from("class_members")
      .select("class_id")
      .eq("student_id", userId)
      .eq("member_role", "teacher"),
  ]);
  const ids = [
    ...new Set([...(owned.data ?? []).map((c) => c.id), ...(co.data ?? []).map((m) => m.class_id)]),
  ];
  return ids.length
    ? `teacher_id.eq.${userId},class_id.in.(${ids.join(",")})`
    : `teacher_id.eq.${userId}`;
}

export const Route = createFileRoute("/_authenticated/assignments/")({
  // The tab lives in the URL so dashboard cards can deep-link into a filter.
  validateSearch: (search: Record<string, unknown>): { tab?: AssignmentTab } => {
    const tab = search["tab"];
    if (typeof tab === "string" && VALID.includes(tab as AssignmentTab)) {
      return { tab: tab as AssignmentTab };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Assignments — ONYX" },
      {
        name: "description",
        content: "Every assignment across your classes, grouped by upcoming, overdue and done.",
      },
      { property: "og:title", content: "Assignments — ONYX" },
      { property: "og:description", content: "All your assignments in one list." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Assignments,
});

function Assignments() {
  const { effectiveRole: viewAs } = useViewRole();
  return viewAs === "institution_admin" ? (
    <InstitutionAdminNotice what="Assignments" />
  ) : (
    <AssignmentsInner />
  );
}

function AssignmentsInner() {
  const { user, role } = useAuth();
  const { effectiveRole } = useViewRole();
  const navigate = useNavigate({ from: "/assignments/" });
  const search = Route.useSearch();
  const tab = search.tab ?? "upcoming";
  const isTeacher = effectiveRole === "teacher" || effectiveRole === "admin";
  const queryClient = useQueryClient();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function exitSelect() {
    setSelecting(false);
    setSelected(new Set());
  }

  async function bulkExtend(days: number) {
    if (!selected.size || bulkBusy) return;
    setBulkBusy(true);
    try {
      const rows = (q.data?.list ?? []).filter((a) => selected.has(a.id));
      const results = await Promise.all(
        rows.map((a) => {
          const base = a.due_date ? new Date(a.due_date) : new Date();
          const next = new Date(base.getTime() + days * 86_400_000).toISOString();
          return supabase.from("assignments").update({ due_date: next }).eq("id", a.id);
        }),
      );
      const failed = results.filter((r) => r.error).length;
      if (failed) toast.error(`${failed} of ${rows.length} could not be updated.`);
      else
        toast.success(
          `Extended ${rows.length} deadline${rows.length === 1 ? "" : "s"} by ${days} day${days === 1 ? "" : "s"}.`,
        );
      await queryClient.invalidateQueries({ queryKey: ["all-assignments"] });
      if (!failed) exitSelect();
    } finally {
      setBulkBusy(false);
    }
  }

  async function bulkArchive() {
    if (!selected.size || bulkBusy) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from("assignments")
        .update({ archived: true })
        .in("id", [...selected]);
      if (error) toast.error("Could not archive the selected assignments.");
      else {
        toast.success(`Archived ${selected.size} assignment${selected.size === 1 ? "" : "s"}.`);
        await queryClient.invalidateQueries({ queryKey: ["all-assignments"] });
        exitSelect();
      }
    } finally {
      setBulkBusy(false);
    }
  }

  const q = useQuery({
    queryKey: ["all-assignments", user?.id, effectiveRole],
    enabled: Boolean(user && effectiveRole),
    queryFn: async () => {
      if (isTeacher) {
        // Assignments the teacher authored, plus everything posted in classes they own or co-teach
        // (an admin or co-teacher may have created it, so teacher_id alone would miss it).
        const { data, error } = await supabase
          .from("assignments")
          .select("id, title, subject, due_date, published, archived, class_id, classes(name)")
          .or(await teacherAssignmentFilter(user!.id))
          .order("due_date", { ascending: true });
        if (error) throw error;
        return { list: data ?? [], byAssignment: new Map<string, { status: string }>() };
      }
      const { data: m, error: membershipError } = await supabase
        .from("class_members")
        .select("class_id")
        .eq("student_id", user!.id);
      if (membershipError) throw membershipError;
      const ids = (m ?? []).map((x) => x.class_id);
      const { data, error: assignmentsError } = ids.length
        ? await supabase
            .from("assignments")
            .select("id, title, subject, due_date, published, archived, class_id, classes(name)")
            .in("class_id", ids)
            .eq("published", true)
            .eq("archived", false)
            .order("due_date", { ascending: true })
        : { data: [], error: null };
      if (assignmentsError) throw assignmentsError;
      const { data: subs, error: submissionsError } = await supabase
        .from("submissions")
        .select("assignment_id, status, is_late")
        .eq("student_id", user!.id);
      if (submissionsError) throw submissionsError;
      return {
        list: data ?? [],
        byAssignment: new Map((subs ?? []).map((s) => [s.assignment_id, s])),
      };
    },
  });

  // Submissions waiting for the teacher — the same rows the dashboard counts.
  const review = useQuery({
    enabled: isTeacher && Boolean(user),
    queryKey: ["teacher-review-queue", user?.id],
    queryFn: async () => {
      const { data: mine, error: mineError } = await supabase
        .from("assignments")
        .select("id, title, classes(name)")
        .or(await teacherAssignmentFilter(user!.id));
      if (mineError) throw mineError;
      const ids = (mine ?? []).map((a) => a.id);
      if (!ids.length) return [];
      const { data, error: reviewError } = await supabase
        .from("submissions")
        .select("id, assignment_id, status, submitted_at, student_id")
        .in("assignment_id", ids)
        .in("status", ["submitted", "late"])
        .order("submitted_at", { ascending: true });
      if (reviewError) throw reviewError;
      const titles = new Map((mine ?? []).map((a) => [a.id, a]));
      return (data ?? []).map((s) => ({ ...s, assignment: titles.get(s.assignment_id) }));
    },
  });

  const list = q.data?.list ?? [];
  const statusOf = (id: string) =>
    (q.data?.byAssignment.get(id)?.status ?? "not_started") as SubmissionStatus;

  const live = list.filter((a) => !a.archived);
  const groups = {
    all: live,
    upcoming: live.filter((a) => bucketOf(a.due_date, statusOf(a.id)) === "upcoming"),
    overdue: live.filter((a) => bucketOf(a.due_date, statusOf(a.id)) === "overdue"),
    done: isTeacher
      ? list.filter((a) => a.archived)
      : live.filter((a) => bucketOf(a.due_date, statusOf(a.id)) === "done"),
  };

  const current: AssignmentTab = VALID.includes(tab) ? tab : "upcoming";

  function Grid({ items }: { items: typeof list }) {
    if (!items.length)
      return <p className="panel p-6 text-sm text-muted-foreground">Nothing here.</p>;
    return (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a, i) => (
          <motion.li
            key={a.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.28 }}
          >
            {selecting ? (
              <button
                type="button"
                onClick={() => toggle(a.id)}
                aria-pressed={selected.has(a.id)}
                className={
                  "panel lift block h-full w-full p-4 text-left " +
                  (selected.has(a.id) ? "ring-2 ring-primary" : "")
                }
              >
                <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                  {selected.has(a.id) ? (
                    <CheckSquare className="size-4 text-primary" />
                  ) : (
                    <Square className="size-4" />
                  )}
                  {selected.has(a.id) ? "Selected" : "Tap to select"}
                </div>
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-medium">{a.title}</p>
                  {!isTeacher && <StatusBadge status={statusOf(a.id)} />}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(a.classes as { name: string } | null)?.name} · {a.subject || "General"}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">Due {formatDue(a.due_date)}</p>
                {daysLate(a.due_date) > 0 && !isTeacher && statusOf(a.id) === "not_started" && (
                  <p className="mt-1 text-sm font-medium text-destructive">Overdue</p>
                )}
              </button>
            ) : (
              <Link
                to="/assignments/$assignmentId"
                params={{ assignmentId: a.id }}
                className="panel lift block h-full p-4 hover:lift-hover"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-medium">{a.title}</p>
                  {!isTeacher && <StatusBadge status={statusOf(a.id)} />}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(a.classes as { name: string } | null)?.name} · {a.subject || "General"}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">Due {formatDue(a.due_date)}</p>
                {daysLate(a.due_date) > 0 && !isTeacher && statusOf(a.id) === "not_started" && (
                  <p className="mt-1 text-sm font-medium text-destructive">Overdue</p>
                )}
              </Link>
            )}
          </motion.li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">Assignments</h1>
          <p className="mt-1 text-muted-foreground">
            {isTeacher ? "Everything you've posted." : "Everything assigned to you."}
          </p>
        </div>
        {isTeacher && current !== "review" && (
          <Button
            variant={selecting ? "secondary" : "outline"}
            size="sm"
            onClick={() => (selecting ? exitSelect() : setSelecting(true))}
          >
            {selecting ? "Cancel" : "Select"}
          </Button>
        )}
      </header>

      {q.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : q.isError ? (
        <div className="panel p-6 text-sm text-destructive">
          Couldn't load assignments. {(q.error as Error).message}
        </div>
      ) : (
        <Tabs
          value={current}
          onValueChange={(v) =>
            void navigate({ to: ".", search: { tab: v as AssignmentTab }, replace: true })
          }
        >
          <TabsList>
            {isTeacher && <TabsTrigger value="all">All ({groups.all.length})</TabsTrigger>}
            <TabsTrigger value="upcoming">Upcoming ({groups.upcoming.length})</TabsTrigger>
            <TabsTrigger value="overdue">Overdue ({groups.overdue.length})</TabsTrigger>
            {isTeacher && (
              <TabsTrigger value="review">To review ({review.data?.length ?? 0})</TabsTrigger>
            )}
            <TabsTrigger value="done">
              {isTeacher ? "Archive" : "Submitted"} ({groups.done.length})
            </TabsTrigger>
          </TabsList>
          {isTeacher && (
            <TabsContent value="all" className="mt-5">
              <Grid items={groups.all} />
            </TabsContent>
          )}
          <TabsContent value="upcoming" className="mt-5">
            <Grid items={groups.upcoming} />
          </TabsContent>
          <TabsContent value="overdue" className="mt-5">
            <Grid items={groups.overdue} />
          </TabsContent>
          {isTeacher && (
            <TabsContent value="review" className="mt-5">
              {review.isLoading ? (
                <Skeleton className="h-24 w-full rounded-xl" />
              ) : (review.data ?? []).length === 0 ? (
                <p className="panel p-6 text-sm text-muted-foreground">
                  Nothing waiting for review.
                </p>
              ) : (
                <ul className="panel divide-y divide-border">
                  {(review.data ?? []).map((s) => (
                    <li key={s.id}>
                      <Link
                        to="/submissions/$submissionId"
                        params={{ submissionId: s.id }}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {s.assignment?.title ?? "Assignment"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {(s.assignment?.classes as { name: string } | null)?.name} ·{" "}
                            {s.submitted_at
                              ? new Date(s.submitted_at).toLocaleString()
                              : "Not submitted"}
                          </p>
                        </div>
                        <StatusBadge status={s.status as SubmissionStatus} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          )}
          <TabsContent value="done" className="mt-5">
            <Grid items={groups.done} />
          </TabsContent>
        </Tabs>
      )}

      {isTeacher && selecting && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="glass fixed inset-x-3 bottom-20 z-40 flex flex-wrap items-center gap-2 rounded-xl border border-border p-3 shadow-lg lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-xl"
        >
          <span className="mr-auto text-sm font-medium">{selected.size} selected</span>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected.size || bulkBusy}
            onClick={() => bulkExtend(1)}
          >
            <CalendarPlus className="mr-1.5 size-4" /> +1 day
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected.size || bulkBusy}
            onClick={() => bulkExtend(3)}
          >
            +3 days
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected.size || bulkBusy}
            onClick={() => bulkExtend(7)}
          >
            +1 week
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected.size || bulkBusy}
            onClick={bulkArchive}
          >
            <Archive className="mr-1.5 size-4" /> Archive
          </Button>
          <Button size="icon" variant="ghost" aria-label="Exit selection" onClick={exitSelect}>
            <X className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
