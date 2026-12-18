import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assignmentEmailText } from "./email-templates/assignment-text";

// Each function verifies the caller caused the event before emailing. Sends are
// best-effort: a failed email never breaks the action that triggered it.

const EMAIL_RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_ASSIGNMENT_BROADCASTS_PER_USER_HOUR = 15;
const MAX_ASSIGNMENT_BROADCASTS_PER_CLASS_HOUR = 5;
const MAX_SINGLE_EMAILS_PER_USER_HOUR = 30;
const recentBroadcastsByUser = new Map<string, number[]>();
const recentBroadcastsByClass = new Map<string, number[]>();
const recentSingleByUser = new Map<string, number[]>();

function consumeRateSlot(bucket: Map<string, number[]>, key: string, limit: number) {
  const now = Date.now();
  const recent = (bucket.get(key) ?? []).filter((ts) => now - ts < EMAIL_RATE_WINDOW_MS);
  if (recent.length >= limit) {
    bucket.set(key, recent);
    return false;
  }
  recent.push(now);
  bucket.set(key, recent);
  return true;
}

const idOnly = (input: { id: string }) => {
  if (!input || typeof input.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id)) {
    throw new Error("Invalid id");
  }
  return { id: input.id };
};

async function assertCallerActive(admin: any, userId: string) {
  const { data } = await admin.from("profiles").select("is_active").eq("id", userId).maybeSingle();
  if (data?.is_active === false) {
    throw new Error("Suspended accounts cannot send notifications.");
  }
}

async function safeSend(template: string, to: string | null | undefined, data: Record<string, unknown>, key: string) {
  if (!to) return false;
  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const r = await sendTemplateEmail(template, to, { templateData: data, idempotencyKey: key });
    return r.sent;
  } catch (e) {
    console.error(`[email] ${template} failed`, e);
    return false;
  }
}

async function profilesById(admin: any, ids: string[]) {
  if (!ids.length) return new Map<string, { email: string | null; full_name: string }>();
  const { data } = await admin.from("profiles").select("id, email, full_name, is_active").in("id", ids);
  return new Map<string, { email: string | null; full_name: string }>(
    (data ?? [])
      .filter((p: any) => p?.is_active !== false)
      .map((p: any) => [p.id, { email: p.email, full_name: p.full_name }]),
  );
}

async function loadTeachableAssignment(supabase: any, userId: string, assignmentId: string) {
  const { data: a } = await supabase
    .from("assignments")
    .select("id, title, due_date, max_marks, class_id, published, archived, classes(name)")
    .eq("id", assignmentId)
    .maybeSingle();
  if (!a) throw new Error("Assignment not found");
  const { data: ok } = await supabase.rpc("is_class_teacher", { _class_id: a.class_id, _user_id: userId });
  if (!ok) throw new Error("Forbidden");
  return a;
}

/** Teacher just created a published assignment: email each student in the class. */
export const emailAssignmentPosted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(idOnly)
  .handler(async ({ data, context }) => {
    const a = await loadTeachableAssignment(context.supabase, context.userId, data.id);
    if (!a.published || a.archived) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCallerActive(supabaseAdmin, context.userId);
    if (
      !consumeRateSlot(recentBroadcastsByUser, context.userId, MAX_ASSIGNMENT_BROADCASTS_PER_USER_HOUR) ||
      !consumeRateSlot(recentBroadcastsByClass, String(a.class_id), MAX_ASSIGNMENT_BROADCASTS_PER_CLASS_HOUR)
    ) {
      return { sent: 0 };
    }
    const { data: members } = await supabaseAdmin
      .from("class_members")
      .select("student_id")
      .eq("class_id", a.class_id)
      .eq("member_role", "student")
      .limit(500);
    const ids = (members ?? []).map((m) => m.student_id);
    const people = await profilesById(supabaseAdmin, ids);
    let sent = 0;
    for (const sid of ids) {
      const p = people.get(sid);
      const ok = await safeSend("assignment-posted", p?.email, {
        name: p?.full_name, title: assignmentEmailText(a.title), dueDate: a.due_date,
        className: assignmentEmailText(a.classes?.name), assignmentId: a.id,
      }, `assignment-posted-${a.id}-${sid}`);
      if (ok) sent++;
    }
    return { sent };
  });

/** Teacher released grades: email each student whose grade is now visible. */
export const emailGradesReleased = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(idOnly)
  .handler(async ({ data, context }) => {
    const a = await loadTeachableAssignment(context.supabase, context.userId, data.id);
    if (a.archived) return { sent: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCallerActive(supabaseAdmin, context.userId);
    const { data: subs } = await supabaseAdmin
      .from("submissions")
      .select("id, student_id, marks_awarded")
      .eq("assignment_id", a.id)
      .eq("grade_released", true)
      .limit(500);
    const people = await profilesById(supabaseAdmin, (subs ?? []).map((s) => s.student_id));
    let sent = 0;
    for (const s of subs ?? []) {
      const p = people.get(s.student_id);
      // Keyed per submission, so releasing again never re-sends the same grade email.
      const ok = await safeSend("grade-released", p?.email, {
        name: p?.full_name, title: assignmentEmailText(a.title), className: assignmentEmailText(a.classes?.name),
        marks: s.marks_awarded, maxMarks: a.max_marks, assignmentId: a.id,
      }, `grade-released-${s.id}`);
      if (ok) sent++;
    }
    return { sent };
  });

/** Student turned in work: confirm to that student only. */
export const emailSubmissionReceived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(idOnly)
  .handler(async ({ data, context }) => {
    const { data: s } = await context.supabase
      .from("submissions")
      .select("id, student_id, submitted_at, is_late, assignment_id, assignments(title)")
      .eq("id", data.id)
      .maybeSingle();
    if (!s || s.student_id !== context.userId || !s.submitted_at) return { sent: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCallerActive(supabaseAdmin, context.userId);
    if (!consumeRateSlot(recentSingleByUser, context.userId, MAX_SINGLE_EMAILS_PER_USER_HOUR)) {
      return { sent: false };
    }
    const p = (await profilesById(supabaseAdmin, [context.userId])).get(context.userId);
    const sent = await safeSend("submission-received", p?.email, {
      name: p?.full_name, title: assignmentEmailText((s as any).assignments?.title), late: s.is_late, assignmentId: s.assignment_id,
    }, `submission-received-${s.id}-${s.submitted_at}`);
    return { sent };
  });

/** A teacher requested co-teacher access: tell the class owner. */
export const emailCoTeacherRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { code: string }) => {
    const code = String(input?.code ?? "").trim().toUpperCase();
    if (!code || code.length > 32) throw new Error("Invalid code");
    return { code };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCallerActive(supabaseAdmin, context.userId);
    if (!consumeRateSlot(recentSingleByUser, context.userId, MAX_SINGLE_EMAILS_PER_USER_HOUR)) {
      return { sent: false };
    }
    const { data: reqs } = await supabaseAdmin
      .from("class_co_teacher_requests")
      .select("id, class_id, full_name")
      .eq("user_id", context.userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5);
    if (!reqs?.length) return { sent: false };
    // The request the caller just created is their newest pending one.
    const req = reqs[0]!;
    const { data: cls } = await supabaseAdmin
      .from("classes").select("id, name, teacher_id").eq("id", req.class_id).maybeSingle();
    if (!cls) return { sent: false };
    const owner = (await profilesById(supabaseAdmin, [cls.teacher_id])).get(cls.teacher_id);
    const sent = await safeSend("co-teacher-request", owner?.email, {
      name: owner?.full_name, requester: assignmentEmailText(req.full_name), className: assignmentEmailText(cls.name), classId: cls.id,
    }, `co-teacher-request-${req.id}`);
    return { sent };
  });
