import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { classJoinUrl } from "@/lib/institution-join";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  Download,
  Link2,
  LogOut,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  UserMinus,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

import { useAuth } from "@/lib/auth";
import { CoTeacherRequests } from "@/components/CoTeacherRequests";
import { CoTeacherCode } from "@/components/CoTeacherCode";
import { downloadCsv, toCsv } from "@/lib/csv";
import { Pagination } from "@/components/Pagination";
import { useViewRole } from "@/lib/viewRole";
import { AssignmentDialog } from "@/components/AssignmentDialog";
import { AssignmentActions, type AssignmentRow } from "@/components/AssignmentActions";
import { DueDateChip } from "@/components/DueDateChip";
import { Announcements } from "@/components/Announcements";
import { ClassDiscussion } from "@/components/ClassDiscussion";
import { ClassSettingsDialog, type ClassRecord } from "@/components/ClassSettingsDialog";
import { EnrollDepartmentStudents } from "@/components/institution/EnrollDepartmentStudents";
import { ClassResources } from "@/components/ClassResources";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/classes/$classId")({
  head: () => ({
    meta: [
      { title: "Class — ONYX" },
      { name: "description", content: "Class roster, assignments and join code." },
      { property: "og:title", content: "Class — ONYX" },
      { property: "og:description", content: "Class roster and assignments." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClassDetail,
});

// The roster comes from a security-definer lookup that never returns email
// addresses: classmates only ever receive names and join dates.
type Member = {
  id: string;
  joined_at: string;
  student_id: string;
  member_role: string;
  full_name: string | null;
  roll_no: string | null;
  er_no: string | null;
  sr_no: string | null;
};

function ClassDetail() {
  const { classId } = Route.useParams();
  const { user, role } = useAuth();
  const { effectiveRole } = useViewRole();
  const qc = useQueryClient();
  const navigate = useNavigate();
  // UI rendering branches on effectiveRole; administrative ownership/permissions checks retain real role
  const isTeacher = effectiveRole === "teacher" || effectiveRole === "admin" || effectiveRole === "institution_admin";
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [newOwner, setNewOwner] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [rosterPage, setRosterPage] = useState(1);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [identityDraft, setIdentityDraft] = useState({
    full_name: "",
    roll_no: "",
    er_no: "",
    sr_no: "",
  });

  const klass = useQuery({
    queryKey: ["class", classId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("id, name, subject, section, description, teacher_id, archived, banner_url")
        .eq("id", classId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      let joinCode = "";
      if (role === "admin" || data.teacher_id === user?.id) {
        const { data: code, error: codeError } = await supabase.rpc("get_class_join_code", {
          _class_id: classId,
        });
        if (codeError) throw codeError;
        joinCode = code ?? "";
      }
      return { ...data, join_code: joinCode } as ClassRecord;
    },
  });

  // The class's department, if any. Kept separate (and failure-tolerant) so the class page
  // keeps working even where the departments migration has not been applied yet.
  const classDept = useQuery({
    queryKey: ["class-department", classId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("department_id, departments(name)")
        .eq("id", classId)
        .maybeSingle();
      if (error || !data) return null;
      const row = data as unknown as { department_id: string | null; departments: { name: string } | null };
      return row.department_id ? { id: row.department_id, name: row.departments?.name ?? "this department" } : null;
    },
    retry: false,
  });

  const bannerPath = klass.data?.banner_url ?? null;
  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    if (!bannerPath) {
      setBanner(null);
      return;
    }
    void supabase.storage
      .from("class-banners")
      .download(bannerPath)
      .then(({ data, error }) => {
        if (error || !data || !alive) return;
        objectUrl = URL.createObjectURL(data);
        setBanner(objectUrl);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bannerPath]);

  const teachers = useQuery({
    enabled: role === "admin" && transferOpen,
    queryKey: ["teacher-options"],
    queryFn: async () => {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher");
      const ids = (roles ?? []).map((r) => r.user_id);
      if (!ids.length) return [] as { id: string; full_name: string }[];
      const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      return (data ?? []) as { id: string; full_name: string }[];
    },
  });

  const transfer = useMutation({
    mutationFn: async () => {
      if (!newOwner) throw new Error("Pick a teacher first");
      const { error } = await supabase.rpc("admin_transfer_class", {
        _class_id: classId,
        _new_teacher: newOwner,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Class ownership transferred");
      setTransferOpen(false);
      void qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const roster = useQuery({
    queryKey: ["roster", classId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_class_roster", { _class_id: classId });
      if (error) throw error;
      return (data ?? []) as Member[];
    },
  });

  const leave = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("leave_class", { _class_id: classId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("You've left this class");
      void qc.invalidateQueries();
      void navigate({ to: "/classes", replace: true });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const assignments = useQuery({
    queryKey: ["class-assignments", classId, isTeacher],
    queryFn: async () => {
      let q = supabase
        .from("assignments")
        .select("*")
        .eq("class_id", classId)
        .order("due_date", { ascending: true });
      if (!isTeacher) q = q.eq("published", true).eq("archived", false);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as AssignmentRow[];
    },
  });

  // Per-student submission progress, always derived from the database.
  const progress = useQuery({
    enabled: isTeacher && (assignments.data ?? []).length > 0,
    queryKey: ["class-progress", classId, (assignments.data ?? []).length],
    queryFn: async () => {
      const ids = (assignments.data ?? []).filter((a) => !a.archived).map((a) => a.id);
      if (!ids.length) return { total: 0, byStudent: new Map<string, number>() };
      const { data } = await supabase
        .from("submissions")
        .select("student_id, status")
        .in("assignment_id", ids);
      const byStudent = new Map<string, number>();
      for (const s of data ?? []) {
        if (["submitted", "late", "reviewed", "completed"].includes(s.status))
          byStudent.set(s.student_id, (byStudent.get(s.student_id) ?? 0) + 1);
      }
      return { total: ids.length, byStudent };
    },
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.from("class_members").delete().eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Student removed");
      void qc.invalidateQueries({ queryKey: ["roster", classId] });
      void qc.invalidateQueries({ queryKey: ["teacher-dash"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMemberIdentity = useMutation({
    mutationFn: async () => {
      if (!editingMember) throw new Error("Choose a student first.");
      const { error } = await (supabase as any).rpc("update_class_member_identity", {
        _class_id: classId,
        _member_id: editingMember.id,
        _full_name: identityDraft.full_name,
        _roll_no: identityDraft.roll_no,
        _er_no: identityDraft.er_no,
        _sr_no: identityDraft.sr_no,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Student details updated");
      setEditingMember(null);
      void qc.invalidateQueries({ queryKey: ["roster", classId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (klass.isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (klass.isError)
    return (
      <div className="panel p-6">
        <p className="text-sm text-muted-foreground">We couldn't load this class.</p>
        <Button className="mt-3" variant="outline" onClick={() => void klass.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!klass.data) return <p className="text-muted-foreground">Class not found.</p>;

  // Only the class owner and platform admins may edit or delete a class.
  const canManage = role === "admin" || klass.data.teacher_id === user?.id;
  const isCoTeacher = isTeacher && !canManage && klass.data.teacher_id !== user?.id;
  const rosterRows = roster.data ?? [];
  const rosterPageSize = 20;
  const rosterPageCount = Math.max(1, Math.ceil(rosterRows.length / rosterPageSize));
  const visibleRoster = rosterRows.slice((rosterPage - 1) * rosterPageSize, rosterPage * rosterPageSize);

  function exportRosterTemplate() {
    downloadCsv("onyx-student-import-template.csv", toCsv(["email", "full_name", "roll_no", "er_no", "sr_no"], [["student@example.com", "Student Name", "12", "ER123", "SR123"]]));
  }

  const all = assignments.data ?? [];

  const active = all.filter((a) => !a.archived && a.published);
  const drafts = all.filter((a) => !a.archived && !a.published);
  const archived = all.filter((a) => a.archived);

  function AssignmentList({ items }: { items: AssignmentRow[] }) {
    if (assignments.isLoading)
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      );
    if (!items.length)
      return <p className="panel p-6 text-sm text-muted-foreground">Nothing here yet.</p>;
    return (
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.map((a) => (
          <li key={a.id} className="panel lift flex items-start gap-3 p-4 hover:lift-hover">
            <Link
              to="/assignments/$assignmentId"
              params={{ assignmentId: a.id }}
              className="min-w-0 flex-1"
            >
              <div className="flex items-center gap-2">
                <p className="truncate font-medium">{a.title}</p>
                {!a.published && (
                  <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                    Draft
                  </span>
                )}
                {a.archived && (
                  <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
                    Archived
                  </span>
                )}
              </div>
              <div className="mt-2">
                <DueDateChip due={a.due_date} size="sm" />
              </div>
            </Link>
            {isTeacher && user && <AssignmentActions assignment={a} teacherId={user.id} />}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-8">
      <Link
        to="/classes"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> All classes
      </Link>

      {banner && (
        <img
          src={banner}
          alt={`${klass.data.name} banner`}
          className="h-28 w-full rounded-xl object-cover sm:h-40"
        />
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">{klass.data.name}</h1>
          <p className="mt-1 text-muted-foreground">
            {[klass.data.subject, klass.data.section].filter(Boolean).join(" · ") || "No subject"}
          </p>
        </div>
        {(!isTeacher || isCoTeacher) && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">
                <LogOut className="mr-1.5 size-4" /> Leave class
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Leave this class?</AlertDialogTitle>
                <AlertDialogDescription>
                  You will no longer have access to this class and its assignments. Your teacher
                  will be notified. Work you already submitted is kept.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    leave.mutate();
                  }}
                  disabled={leave.isPending}
                >
                  Leave class
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(klass.data!.join_code);
                toast.success("Join code copied");
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 font-mono text-sm tracking-widest"
            >
              {klass.data.join_code}
              <Copy className="size-3.5" />
            </button>
            <CoTeacherCode classId={classId} />
            <Button
              variant="outline"
              className="hidden sm:inline-flex"
              onClick={() => {
                void navigator.clipboard.writeText(
                  classJoinUrl(klass.data!.join_code),
                );
                toast.success("Invitation link copied");
              }}
            >
              <Link2 className="mr-1.5 size-4" /> Invite link
            </Button>
            <Button
              variant="outline"
              className="hidden sm:inline-flex"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="mr-1.5 size-4" /> Settings
            </Button>
            {role === "admin" && (
              <Button
                variant="outline"
                className="hidden sm:inline-flex"
                onClick={() => setTransferOpen(true)}
              >
                <Users className="mr-1.5 size-4" /> Transfer
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="sm:hidden"
                  aria-label="More actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      classJoinUrl(klass.data!.join_code),
                    );
                    toast.success("Invitation link copied");
                  }}
                >
                  <Link2 className="mr-2 size-4" /> Invite link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                  <Settings className="mr-2 size-4" /> Settings
                </DropdownMenuItem>
                {role === "admin" && (
                  <DropdownMenuItem onClick={() => setTransferOpen(true)}>
                    <Users className="mr-2 size-4" /> Transfer
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button onClick={() => setOpen(true)}>
              <Plus className="mr-1.5 size-4" /> New assignment
            </Button>
            {user && (
              <AssignmentDialog
                open={open}
                onOpenChange={setOpen}
                classId={classId}
                teacherId={user.id}
                onSaved={(id) =>
                  void navigate({
                    to: "/assignments/$assignmentId",
                    params: { assignmentId: id },
                  })
                }
              />
            )}
            <ClassSettingsDialog
              open={settingsOpen}
              onOpenChange={setSettingsOpen}
              klass={klass.data}
            />
            <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Transfer class ownership</DialogTitle>
                </DialogHeader>
                <div className="space-y-1.5">
                  <Label>New owner</Label>
                  <Select value={newOwner} onValueChange={setNewOwner}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a teacher" />
                    </SelectTrigger>
                    <SelectContent>
                      {(teachers.data ?? []).map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.full_name || t.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button onClick={() => transfer.mutate()} disabled={transfer.isPending}>
                    Transfer class
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </header>

      {canManage && <CoTeacherRequests classId={classId} />}

      <Tabs defaultValue="assignments">
        <TabsList>
          <TabsTrigger value="assignments">Assignments ({active.length})</TabsTrigger>
          {isTeacher && <TabsTrigger value="drafts">Drafts ({drafts.length})</TabsTrigger>}
          {isTeacher && <TabsTrigger value="archived">Archived ({archived.length})</TabsTrigger>}
          <TabsTrigger value="students">
            {isTeacher ? "Students" : "Classmates"} ({roster.data?.length ?? 0})
          </TabsTrigger>

          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
          <TabsTrigger value="discussion">Discussion</TabsTrigger>
        </TabsList>

        <TabsContent value="announcements" className="mt-5">
          <Announcements
            classId={classId}
            canPost={canManage}
            emptyText="No class announcements yet."
          />
        </TabsContent>
        <TabsContent value="resources" className="mt-5">
          <ClassResources classId={classId} canManage={canManage} />
        </TabsContent>
        <TabsContent value="discussion" className="mt-5">
          <ClassDiscussion classId={classId} canModerate={canManage} />
        </TabsContent>

        <TabsContent value="assignments" className="mt-5 space-y-3">
          <AssignmentList items={active} />
        </TabsContent>
        {isTeacher && (
          <TabsContent value="drafts" className="mt-5 space-y-3">
            <AssignmentList items={drafts} />
          </TabsContent>
        )}
        {isTeacher && (
          <TabsContent value="archived" className="mt-5 space-y-3">
            <AssignmentList items={archived} />
          </TabsContent>
        )}

        <TabsContent value="students" className="mt-5">
          {isTeacher && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={exportRosterTemplate}>
                <Download className="mr-1.5 size-4" /> CSV template
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/classes/$classId/import" params={{ classId }}>
                  Import Students
                </Link>
              </Button>
            </div>
          )}
          {isTeacher && classDept.data && (
            <div className="mb-4">
              <EnrollDepartmentStudents
                classId={classId}
                departmentId={classDept.data.id}
                departmentName={classDept.data.name}
              />
            </div>
          )}
          {roster.isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : roster.isError ? (
            <div className="panel p-6">
              <p className="text-sm text-muted-foreground">We couldn't load the roster.</p>
              <Button className="mt-3" variant="outline" onClick={() => void roster.refetch()}>
                Try again
              </Button>
            </div>
          ) : rosterRows.length === 0 ? (
            <p className="panel p-6 text-sm text-muted-foreground">
              {isTeacher ? "No students yet. Share the join code above." : "No classmates yet."}
            </p>
          ) : (
            <ul className="panel divide-y divide-border">
              {visibleRoster.map((m) => {
                const name = m.full_name?.trim() || "Student";
                const identifiers = [
                  m.roll_no && `Roll ${m.roll_no}`,
                  m.er_no && `ER ${m.er_no}`,
                  m.sr_no && `Sr ${m.sr_no}`,
                ]
                  .filter(Boolean)
                  .join(" · ");
                const submitted = progress.data?.byStudent.get(m.student_id) ?? 0;
                const total = progress.data?.total ?? 0;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 p-4">
                    <Avatar className="size-9">
                      <AvatarFallback className="text-xs">
                        {name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{name}</p>
                      {identifiers && (
                        <p className="truncate text-xs text-muted-foreground">{identifiers}</p>
                      )}
                    </div>

                    <div className="text-xs text-muted-foreground">
                      Joined {new Date(m.joined_at).toLocaleDateString()}
                    </div>
                    <span className="rounded-full border border-success/40 bg-success/15 px-2 py-0.5 text-xs text-success">
                      {total > 0 ? `Active · ${submitted}/${total} submitted` : "Active"}
                    </span>
                    {isTeacher && m.member_role === "student" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit student details"
                        title="Edit student details"
                        onClick={() => {
                          setEditingMember(m);
                          setIdentityDraft({
                            full_name: m.full_name ?? "",
                            roll_no: m.roll_no ?? "",
                            er_no: m.er_no ?? "",
                            sr_no: m.sr_no ?? "",
                          });
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    )}
                    {isTeacher && (m.member_role === "student" || canManage) && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Remove ${name}`}>
                            <UserMinus className="size-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {name} from this class?</AlertDialogTitle>
                            <AlertDialogDescription>
                              They will lose access to this class's assignments. They can rejoin
                              with the join code.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={(e) => {
                                e.preventDefault();
                                removeMember.mutate(m.id);
                              }}
                              disabled={removeMember.isPending}
                            >
                              Remove student
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog
        open={editingMember !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !updateMemberIdentity.isPending) setEditingMember(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit student details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="roster-full-name">Full name</Label>
              <Input
                id="roster-full-name"
                value={identityDraft.full_name}
                onChange={(event) => setIdentityDraft((current) => ({ ...current, full_name: event.target.value }))}
                maxLength={120}
                autoComplete="name"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="roster-roll-no">Roll No.</Label>
                <Input
                  id="roster-roll-no"
                  value={identityDraft.roll_no}
                  onChange={(event) => setIdentityDraft((current) => ({ ...current, roll_no: event.target.value }))}
                  maxLength={80}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="roster-er-no">ER No.</Label>
                <Input
                  id="roster-er-no"
                  value={identityDraft.er_no}
                  onChange={(event) => setIdentityDraft((current) => ({ ...current, er_no: event.target.value }))}
                  maxLength={80}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="roster-sr-no">Sr No.</Label>
                <Input
                  id="roster-sr-no"
                  value={identityDraft.sr_no}
                  onChange={(event) => setIdentityDraft((current) => ({ ...current, sr_no: event.target.value }))}
                  maxLength={80}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter at least one identifier: Roll No., ER No., or Sr No.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingMember(null)}
              disabled={updateMemberIdentity.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => updateMemberIdentity.mutate()}
              disabled={
                updateMemberIdentity.isPending ||
                !identityDraft.full_name.trim() ||
                (!identityDraft.roll_no.trim() &&
                  !identityDraft.er_no.trim() &&
                  !identityDraft.sr_no.trim())
              }
            >
              {updateMemberIdentity.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
