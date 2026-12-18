import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidEmail } from "@/lib/email-validation";

type ImportStudent = {
  email: string;
  full_name: string;
  roll_no?: string;
  er_no?: string;
  sr_no?: string;
};

export const importClassStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { classId: string; students: ImportStudent[] }) => {
    if (
      !input ||
      typeof input.classId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(input.classId) ||
      !Array.isArray(input.students)
    ) {
      throw new Error("Invalid student import");
    }
    if (input.students.length > 500) throw new Error("CSV is limited to 500 students at a time");
    return {
      classId: input.classId,
      students: input.students.map((s) => {
        const rawEmail = typeof s?.email === "string" ? s.email : "";
        if (rawEmail.length > 320) throw new Error("Email address is too long");
        return {
          email: rawEmail.trim().toLowerCase(),
          full_name: String(s?.full_name ?? "").trim().slice(0, 160),
          roll_no: String(s?.roll_no ?? "").trim().slice(0, 64),
          er_no: String(s?.er_no ?? "").trim().slice(0, 64),
          sr_no: String(s?.sr_no ?? "").trim().slice(0, 64),
        };
      }),
    };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      INELIGIBLE_STUDENT_IMPORT_REASON,
      resolveAuthorizedImportContext,
    } = await import("@/lib/class-student-import.server");

    const emails = [
      ...new Set(data.students.map((s) => s.email).filter((email) => isValidEmail(email))),
    ];
    const { klass, eligibleByEmail } = await resolveAuthorizedImportContext({
      supabase: context.supabase,
      userId: context.userId,
      classId: data.classId,
      emails,
    });

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("class_members")
      .select("student_id, member_role")
      .eq("class_id", data.classId);
    if (existingError) throw new Error(existingError.message);

    const existingIds = new Set((existing ?? []).map((m) => m.student_id));
    const limRes = await supabaseAdmin.rpc("plan_limit", {
      _user_id: klass.teacher_id,
      _key: "max_students_per_class",
    });
    if (limRes.error) throw new Error(limRes.error.message);
    const limit = Number(limRes.data ?? 30);
    let currentCount = (existing ?? []).filter((m) => m.member_role === "student").length;

    const results = { imported: 0, skipped: 0, errors: [] as string[] };

    for (const [index, student] of data.students.entries()) {
      if (!student.email || !isValidEmail(student.email)) {
        results.skipped += 1;
        results.errors.push(`Row ${index + 2}: a valid email is required`);
        continue;
      }
      const profile = eligibleByEmail.get(student.email);
      if (!profile) {
        results.skipped += 1;
        results.errors.push(`Row ${index + 2}: ${INELIGIBLE_STUDENT_IMPORT_REASON}`);
        continue;
      }
      if (!student.full_name) student.full_name = profile.full_name?.trim() ?? "";
      if (!student.full_name || !(student.roll_no || student.er_no || student.sr_no)) {
        results.skipped += 1;
        results.errors.push(
          `Row ${index + 2}: full_name and at least one of roll_no, er_no or sr_no are required`,
        );
        continue;
      }
      const isNewMember = !existingIds.has(profile.id);
      if (isNewMember && limit >= 0 && currentCount >= limit) {
        results.skipped += 1;
        results.errors.push(`Row ${index + 2}: class student limit of ${limit} reached`);
        continue;
      }

      const { error } = await supabaseAdmin.from("class_members").upsert(
        {
          class_id: data.classId,
          student_id: profile.id,
          full_name: student.full_name,
          roll_no: student.roll_no || null,
          er_no: student.er_no || null,
          sr_no: student.sr_no || null,
          member_role: "student",
        },
        { onConflict: "class_id,student_id" },
      );
      if (error) {
        results.skipped += 1;
        results.errors.push(`Row ${index + 2}: ${error.message}`);
      } else {
        results.imported += 1;
        if (isNewMember) {
          existingIds.add(profile.id);
          currentCount += 1;
        }
      }
    }

    return results;
  });
