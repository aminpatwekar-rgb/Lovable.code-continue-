import { emailCoTeacherRequest } from "@/lib/notify-email.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { ChevronRight, Copy, Plus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useViewRole } from "@/lib/viewRole";
import { makeJoinCode } from "@/lib/assignments";
import { fetchMyDepartments } from "@/lib/institution-departments";
import { SPRING_PRESS, getPressProps } from "@/lib/motionPresets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/classes/")({
  head: () => ({
    meta: [
      { title: "Classes — ONYX" },
      {
        name: "description",
        content: "Create classes, share join codes, and manage your class rosters.",
      },
      { property: "og:title", content: "Classes — ONYX" },
      { property: "og:description", content: "Your classes and join codes in one place." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Classes,
});

function Classes() {
  const { role, user, profile } = useAuth();
  const { effectiveRole } = useViewRole();
  const shouldReduceMotion = useReducedMotion();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [section, setSection] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [studentName, setStudentName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [erNo, setErNo] = useState("");
  const [srNo, setSrNo] = useState("");

  const isTeacher = effectiveRole === "teacher" || effectiveRole === "admin" || effectiveRole === "institution_admin";

  const classes = useQuery({
    queryKey: ["classes", user?.id, effectiveRole],
    enabled: Boolean(user && effectiveRole),
    queryFn: async () => {
      if (isTeacher) {
        const { data: owned, error } = await supabase
          .from("classes")
          .select("id, name, subject, section, description, class_members(count)")
          .eq("teacher_id", user!.id)
          .order("created_at", { ascending: false });
        if (error) throw error;
        // Classes this teacher joined as a co-teacher.
        const { data: mine, error: mineError } = await supabase
          .from("class_members")
          .select("class_id")
          .eq("student_id", user!.id)
          .eq("member_role", "teacher");
        if (mineError) throw mineError;
        const ownedIds = new Set((owned ?? []).map((c) => c.id));
        const coIds = (mine ?? []).map((x) => x.class_id).filter((id) => !ownedIds.has(id));
        let co: typeof owned = [];
        if (coIds.length) {
          const { data: coData, error: coError } = await supabase
            .from("classes")
            .select("id, name, subject, section, description, class_members(count)")
            .in("id", coIds);
          if (coError) throw coError;
          co = coData ?? [];
        }
        const ownedWithCodes = await Promise.all(
          (owned ?? []).map(async (c) => {
            const { data: joinCode, error: codeError } = await supabase.rpc("get_class_join_code", {
              _class_id: c.id,
            });
            if (codeError) throw codeError;
            return { ...c, join_code: joinCode ?? "" };
          }),
        );
        return [
          ...ownedWithCodes.map((c) => ({ ...c, coTeacher: false })),
          ...(co ?? []).map((c) => ({ ...c, join_code: "", coTeacher: true })),
        ];
      }
      const { data: m, error: membershipError } = await supabase
        .from("class_members")
        .select("class_id")
        .eq("student_id", user!.id);
      if (membershipError) throw membershipError;
      const ids = (m ?? []).map((x) => x.class_id);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from("classes")
        .select("id, name, subject, section, description, class_members(count)")
        .in("id", ids);
      if (error) throw error;
      return (data ?? []).map((c) => ({ ...c, join_code: "", coTeacher: false }));
    },
  });

  // Departments this teacher belongs to (set up by their institution admin). Empty for independent teachers.
  const myDepartments = useQuery({
    queryKey: ["my-departments", user?.id],
    queryFn: fetchMyDepartments,
    enabled: !!user,
    retry: false,
  });
  const departments = myDepartments.data ?? [];
  const effectiveDepartmentId = departmentId || (role === "admin" ? "" : departments.length === 1 ? (departments[0]?.id ?? "") : "");

  const create = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Class name is required");
      if (departments.length > 0 && !effectiveDepartmentId && role !== "admin") throw new Error("Choose a department for this class");
      const { error } = await supabase.from("classes").insert({
        name: name.trim().slice(0, 120),
        subject: subject.trim() || null,
        section: section.trim() || null,
        description: description.trim() || null,
        join_code: makeJoinCode(),
        teacher_id: user!.id,
        // Only sent for department classes, so creating a class never depends on the new column otherwise.
        ...(effectiveDepartmentId ? { department_id: effectiveDepartmentId } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Class created");
      setOpen(false);
      setName("");
      setSubject("");
      setSection("");
      setDescription("");
      setDepartmentId("");
      void qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [coOpen, setCoOpen] = useState(false);
  const [coCode, setCoCode] = useState("");
  const joinAsCoTeacher = useMutation({
    mutationFn: async () => {
      if (!coCode.trim()) throw new Error("Enter the co-teacher code");
      const { data, error } = await supabase.rpc("request_co_teacher_access", {
        _code: coCode.trim().toUpperCase(),
        _full_name: profile?.full_name?.trim() || "",
      });
      if (error) throw error;
      if (data !== "member") void emailCoTeacherRequest({ data: { code: coCode.trim() } }).catch(() => {});
      return data as string;
    },
    onSuccess: (status) => {
      if (status === "member") toast.success("You're already a co-teacher in this class");
      else toast.success("Request sent. The class owner must approve it before you get access.");
      setCoOpen(false);
      setCoCode("");
      void qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const join = useMutation({
    mutationFn: async () => {
      const identity = {
        _full_name: studentName.trim() || profile?.full_name?.trim() || "",
        _roll_no: rollNo.trim(),
        _er_no: erNo.trim(),
        _sr_no: srNo.trim(),
      };
      if (!code.trim()) throw new Error("Enter the join code");
      if (!identity._full_name) throw new Error("Full name is required");
      if (!identity._roll_no && !identity._er_no && !identity._sr_no) {
        throw new Error("Enter at least one identifier: Roll No., ER No., or Sr No.");
      }
      // The database owns the duplicate check, so two simultaneous joins with
      // the same Roll/ER/Sr No. still cannot both succeed.
      const { data, error } = await supabase.rpc("join_class_by_code", {
        _code: code.trim().toUpperCase(),
        ...identity,
      });
      if (error) throw error;
      if (!data) throw new Error("No class found with that code");
      return data;
    },
    onSuccess: () => {
      toast.success("You've joined the class");
      setJoinOpen(false);
      setCode("");
      setRollNo("");
      setErNo("");
      setSrNo("");
      void qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold">Classes</h1>
          <p className="mt-1 text-muted-foreground">
            {isTeacher
              ? "Create a class and share the join code with your students, or join a colleague's class as co-teacher."
              : "Classes you've joined."}
          </p>
        </div>
        {isTeacher ? (
          <div className="flex flex-wrap items-center gap-2">
          {effectiveRole !== "institution_admin" && (
          <Dialog open={coOpen} onOpenChange={setCoOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Users className="mr-1.5 size-4" /> Request co-teacher access
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Request to co-teach a class</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cocode">Co-teacher code</Label>
                  <Input
                    id="cocode"
                    maxLength={16}
                    value={coCode}
                    onChange={(e) => setCoCode(e.target.value.toUpperCase())}
                    placeholder="A1B2C3D4E5F60789"
                    className="font-mono tracking-[0.3em] uppercase"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Ask the class owner for the class&apos;s co-teacher code (it is different from the student join code). Your request goes to the owner, and you
                  only get access once they approve it. As a co-teacher you can then view the
                  roster, take attendance, grade submissions and add your own assignments and
                  quizzes. Only the owner can edit or delete the class.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => joinAsCoTeacher.mutate()} disabled={joinAsCoTeacher.isPending}>
                  {joinAsCoTeacher.isPending ? "Sending…" : "Send request"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-1.5 size-4" /> New class
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a class</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cname">Class name</Label>
                  <Input
                    id="cname"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Physics 101"
                  />
                </div>
                {departments.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="cdept">Department</Label>
                    <select
                      id="cdept"
                      value={effectiveDepartmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {role === "admin" ? <option value="">No department (standalone class)</option> : departments.length > 1 ? <option value="">Choose a department…</option> : null}
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      Students of this department can be added to the class without sharing the code.
                    </p>
                  </div>
                ) : profile?.institution ? (
                  <p className="rounded-md border border-dashed border-border p-2.5 text-xs text-muted-foreground">
                    You're not in a department yet. Ask your institution admin to add you, then new classes can be linked to it.
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="csub">Subject</Label>
                    <Input
                      id="csub"
                      maxLength={60}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="csec">Section</Label>
                    <Input
                      id="csec"
                      maxLength={30}
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cdesc">Description</Label>
                  <Textarea
                    id="cdesc"
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => create.mutate()} disabled={create.isPending}>
                  Create class
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          </div>
        ) : (
          <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-1.5 size-4" /> Join class
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Join a class</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="code">Join code</Label>
                  <Input
                    id="code"
                    maxLength={12}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="AB12CD34EF56"
                    className="font-mono tracking-[0.3em] uppercase"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sname">Full name</Label>
                  <Input
                    id="sname"
                    maxLength={100}
                    value={studentName || profile?.full_name || ""}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Mohammed Amin"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="roll">Roll No.</Label>
                    <Input
                      id="roll"
                      maxLength={40}
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="er">ER No.</Label>
                    <Input
                      id="er"
                      maxLength={40}
                      value={erNo}
                      onChange={(e) => setErNo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sr">Sr No.</Label>
                    <Input
                      id="sr"
                      maxLength={40}
                      value={srNo}
                      onChange={(e) => setSrNo(e.target.value)}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Enter at least one identifier. Any identifier you provide must be unique
                  inside the class so your teacher can match your work.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => join.mutate()} disabled={join.isPending}>
                  {join.isPending ? "Joining…" : "Join"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      {classes.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : classes.isError ? (
        <div className="panel p-6 text-sm text-destructive">
          Couldn't load classes. {(classes.error as Error).message}
        </div>
      ) : (classes.data ?? []).length === 0 ? (
        <p className="panel p-8 text-center text-sm text-muted-foreground">
          {isTeacher ? "No classes yet." : "You haven't joined any classes yet."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {(classes.data ?? []).map((c, i) => (
              <motion.div
                key={c.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                {...(!shouldReduceMotion ? { whileTap: { scale: 0.98 } } : {})}
                transition={{
                  delay: Math.min(i * 0.035, 0.3),
                  duration: 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Link
                  to="/classes/$classId"
                  params={{ classId: c.id }}
                  className="group panel lift block h-full border border-border shadow-sm p-5 cursor-pointer hover:border-primary/40 hover:lift-hover"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                      {c.name}
                    </h2>
                    {c.coTeacher && (
                      <span className="ml-auto mr-1 shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        Co-teacher
                      </span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground opacity-60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 group-hover:text-primary mt-0.5" />
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {[c.subject, c.section].filter(Boolean).join(" · ") || "No subject"}
                  </p>
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Users className="size-3.5" />
                      {(c.class_members as unknown as { count: number }[])?.[0]?.count ?? 0}{" "}
                      students
                    </span>
                    {isTeacher && c.join_code && (
                      <motion.button
                        type="button"
                        {...getPressProps(shouldReduceMotion, { hoverScale: 1.05, tapScale: 0.95 })}
                        onClick={(e) => {
                          e.preventDefault();
                          void navigator.clipboard.writeText(c.join_code);
                          toast.success("Join code copied");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 font-mono text-xs tracking-widest cursor-pointer hover:bg-muted"
                      >
                        {c.join_code}
                        <Copy className="size-3" />
                      </motion.button>
                    )}
                  </div>
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
