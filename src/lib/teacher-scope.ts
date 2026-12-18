import { supabase } from "@/integrations/supabase/client";

/** Ids of classes the user owns or co-teaches. */
export async function teacherClassIds(userId: string): Promise<string[]> {
  const [owned, co] = await Promise.all([
    supabase.from("classes").select("id").eq("teacher_id", userId),
    supabase
      .from("class_members")
      .select("class_id")
      .eq("student_id", userId)
      .eq("member_role", "teacher"),
  ]);
  if (owned.error) throw owned.error;
  if (co.error) throw co.error;
  return [
    ...new Set([...(owned.data ?? []).map((c) => c.id), ...(co.data ?? []).map((m) => m.class_id)]),
  ];
}

/**
 * PostgREST `or` filter for rows (assignments, quizzes) I created OR that sit in a class I teach.
 * An admin or co-teacher may have posted the item, so `teacher_id` alone would miss it.
 * Pass `classIds` if you already have them to skip a lookup.
 */
export async function teacherOwnedFilter(userId: string, classIds?: string[]): Promise<string> {
  const ids = classIds ?? (await teacherClassIds(userId));
  return ids.length
    ? `teacher_id.eq.${userId},class_id.in.(${ids.join(",")})`
    : `teacher_id.eq.${userId}`;
}
