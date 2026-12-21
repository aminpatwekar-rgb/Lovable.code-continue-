type ClassInfoRow = {
  id: string;
  teacher_id: string;
  institution_id: string | null;
};

type ProfileAccessRow = {
  institution_id: string | null;
  is_active: boolean | null;
};

type RoleRow = {
  role: string;
};

type MemberRow = {
  student_id: string;
};

export async function getActiveCallerScope(userId: string): Promise<{
  userId: string;
  isAdmin: boolean;
  isTeacher: boolean;
  institutionId: string | null;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: rolesRaw, error: rolesError }, { data: profileRaw, error: profileError }] =
    await Promise.all([
      supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
      supabaseAdmin
        .from("profiles")
        .select("institution_id, is_active")
        .eq("id", userId)
        .maybeSingle(),
    ]);
  if (rolesError) throw new Error(rolesError.message);
  if (profileError) throw new Error(profileError.message);

  const profile = profileRaw as ProfileAccessRow | null;
  if (profile?.is_active === false) {
    throw new Error("Suspended accounts cannot access grading.");
  }

  const roleSet = new Set(((rolesRaw ?? []) as RoleRow[]).map((r) => r.role));
  return {
    userId,
    isAdmin: roleSet.has("admin"),
    isTeacher: roleSet.has("teacher"),
    institutionId: profile?.institution_id ?? null,
  };
}

export async function assertCanGradeClassItem({
  userId,
  classId,
  forbiddenMessage,
}: {
  userId: string;
  classId: string;
  creatorId: string;
  forbiddenMessage: string;
}) {
  const scope = await getActiveCallerScope(userId);
  if (!scope.isAdmin && !scope.isTeacher) {
    throw new Error(forbiddenMessage);
  }
  if (scope.isAdmin) return scope;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: klassRaw, error: classError }, { data: membershipRaw, error: memberError }] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, teacher_id, institution_id")
        .eq("id", classId)
        .maybeSingle(),
      supabaseAdmin
        .from("class_members")
        .select("student_id")
        .eq("class_id", classId)
        .eq("student_id", userId)
        .eq("member_role", "teacher")
        .maybeSingle(),
    ]);
  if (classError) throw new Error(classError.message);
  if (memberError) throw new Error(memberError.message);

  const klass = klassRaw as ClassInfoRow | null;
  if (!klass) throw new Error("Class not found.");
  if (klass.institution_id && scope.institutionId !== klass.institution_id) {
    throw new Error(forbiddenMessage);
  }

  const isClassOwner = klass.teacher_id === userId;
  const isCoTeacher = Boolean(membershipRaw as MemberRow | null);
  // Creating an item is not continuing permission after leaving its class.
  if (!isClassOwner && !isCoTeacher) {
    throw new Error(forbiddenMessage);
  }
  return scope;
}
