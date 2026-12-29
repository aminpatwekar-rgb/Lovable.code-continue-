import { hasVerifiedInvitationEmail } from "@/lib/institution-admin-verification";

export const INELIGIBLE_STUDENT_IMPORT_REASON =
  "Student is not eligible for import into this class.";

export type EligibleImportProfile = {
  id: string;
  email: string;
  full_name: string | null;
};

export type ImportClassRecord = {
  id: string;
  teacher_id: string;
  archived: boolean;
  institution_id: string | null;
  department_id: string | null;
};

type RpcClient = {
  rpc: (
    fn: never,
    args: never,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};

type AdminProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  institution_id: string | null;
  is_active: boolean | null;
};

type AdminRoleRow = {
  user_id: string;
  role: string;
};

type AdminDeptMemberRow = {
  user_id: string;
};

export function validateClassUuid(classId: unknown): string {
  if (typeof classId !== "string" || !/^[0-9a-f-]{36}$/i.test(classId)) {
    throw new Error("A valid class is required.");
  }
  return classId;
}

export async function resolveAuthorizedImportContext({
  supabase,
  userId,
  classId,
  emails,
}: {
  supabase: RpcClient;
  userId: string;
  classId: string;
  emails: string[];
}): Promise<{
  klass: ImportClassRecord;
  eligibleByEmail: Map<string, EligibleImportProfile>;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: klassRaw, error: classError } = await supabaseAdmin
    .from("classes")
    .select("id, teacher_id, archived, institution_id, department_id")
    .eq("id", classId)
    .maybeSingle();
  if (classError) throw classError;
  const klass = klassRaw as ImportClassRecord | null;
  if (!klass) throw new Error("Class not found.");

  const [
    { data: canManageClass, error: classTeacherError },
    { data: isAdminRaw, error: adminError },
    { data: isInstAdminRaw, error: instAdminError },
    { data: callerProfileRaw, error: callerProfileError },
  ] = await Promise.all([
    supabase.rpc("is_class_teacher" as never, {
      _class_id: classId,
      _user_id: userId,
    } as never),
    supabase.rpc("has_role" as never, {
      _user_id: userId,
      _role: "admin",
    } as never),
    klass.institution_id
      ? supabase.rpc("is_institution_admin" as never, {
          _institution_id: klass.institution_id,
        } as never)
      : Promise.resolve({ data: false, error: null }),
    supabaseAdmin
      .from("profiles")
      .select("id, institution_id, is_active")
      .eq("id", userId)
      .maybeSingle(),
  ]);

  if (classTeacherError) throw new Error("Could not verify class permissions.");
  if (adminError) throw new Error("Could not verify administrator permissions.");
  if (instAdminError) throw new Error("Could not verify institution permissions.");
  if (callerProfileError) throw new Error("Could not verify account status.");
  const callerProfile = callerProfileRaw as {
    id: string;
    institution_id: string | null;
    is_active: boolean | null;
  } | null;
  if (callerProfile?.is_active === false) {
    throw new Error("Suspended accounts cannot import students.");
  }

  const isAdmin = Boolean(isAdminRaw);
  const isInstAdmin = Boolean(isInstAdminRaw);
  if (!canManageClass && !isAdmin && !isInstAdmin) {
    throw new Error("You are not allowed to import students into this class.");
  }

  const featureAllowed = await supabase.rpc("enforce_csv_import_feature" as never, {
    _class_id: classId,
  } as never);
  if (featureAllowed.error) throw featureAllowed.error;
  if (!featureAllowed.data) {
    throw new Error("CSV student import is not included in your current plan.");
  }

  // Non-admin teachers cannot probe arbitrary ONYX accounts outside an institution boundary.
  if (!isAdmin) {
    if (!klass.institution_id) {
      throw new Error(
        "CSV student import by email is only available for institution-managed classes or platform administrators. Share the class join code so students can join directly.",
      );
    }
    if (!isInstAdmin && callerProfile?.institution_id !== klass.institution_id) {
      throw new Error("You can only import students belonging to this class's institution.");
    }
  }

  const eligibleByEmail = new Map<string, EligibleImportProfile>();
  if (!emails.length) {
    return { klass, eligibleByEmail };
  }

  let profileQuery = supabaseAdmin
    .from("profiles")
    .select("id, email, full_name, institution_id, is_active");
  if (klass.institution_id) {
    profileQuery = profileQuery.eq("institution_id", klass.institution_id);
  }
  const { data: profilesRaw, error: profilesError } = await profileQuery.in("email", emails);
  if (profilesError) throw profilesError;

  const activeProfiles = ((profilesRaw ?? []) as AdminProfileRow[]).filter(
    (p) => p && p.is_active !== false && typeof p.email === "string",
  );
  if (!activeProfiles.length) {
    return { klass, eligibleByEmail };
  }

  const profileIds = activeProfiles.map((p) => p.id);
  const { data: roleRowsRaw, error: rolesError } = await supabaseAdmin
    .from("user_roles")
    .select("user_id, role")
    .in("user_id", profileIds);
  if (rolesError) throw rolesError;

  const rolesByUser = new Map<string, Set<string>>();
  for (const r of (roleRowsRaw ?? []) as AdminRoleRow[]) {
    const set = rolesByUser.get(r.user_id) ?? new Set<string>();
    set.add(String(r.role));
    rolesByUser.set(r.user_id, set);
  }

  let departmentStudentIds: Set<string> | null = null;
  if (klass.department_id && !isAdmin && !isInstAdmin) {
    const { data: deptMembersRaw, error: deptError } = await supabaseAdmin
      .from("department_members")
      .select("user_id")
      .eq("department_id", klass.department_id)
      .eq("role", "student")
      .in("user_id", profileIds);
    if (deptError) throw deptError;
    departmentStudentIds = new Set(
      ((deptMembersRaw ?? []) as AdminDeptMemberRow[]).map((m) => String(m.user_id)),
    );
  }

  for (const p of activeProfiles) {
    const roles = rolesByUser.get(p.id);
    if (!roles?.has("student") || roles.has("admin")) continue;
    if (departmentStudentIds && !departmentStudentIds.has(p.id)) continue;
    const normalizedEmail = String(p.email).trim().toLowerCase();
    const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(p.id);
    if (accountError || !hasVerifiedInvitationEmail(account?.user, normalizedEmail)) continue;
    eligibleByEmail.set(normalizedEmail, {
      id: p.id,
      email: normalizedEmail,
      full_name: p.full_name ?? null,
    });
  }

  return { klass, eligibleByEmail };
}
