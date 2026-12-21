import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { csvObjects } from "@/lib/csv";
import { isValidEmail } from "@/lib/email-validation";
import { hasVerifiedInvitationEmail } from "@/lib/institution-admin-verification";

/**
 * Permanently deletes a platform user. Admin-only: the caller's role is verified
 * through their own (RLS-scoped) client before any privileged work happens.
 */
export const deletePlatformUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { userId: string }) => {
    if (!input || typeof input.userId !== "string" || input.userId.length < 10) {
      throw new Error("A valid user id is required");
    }
    return { userId: input.userId };
  })
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) {
      throw new Error("You cannot delete your own account");
    }

    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error("Could not verify permissions");
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetAuthResult, error: targetAuthError } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (targetAuthError || !targetAuthResult.user) throw new Error("Could not verify the target account");
    if (targetAuthResult.user.email?.trim().toLowerCase() === "aminpatwekar@gmail.com") {
      throw new Error("The primary platform administrator account is protected and cannot be deleted.");
    }

    const { data: targetRoles, error: targetRolesError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    if (targetRolesError) throw new Error("Could not verify target account roles");
    const isTargetAdmin = (targetRoles ?? []).some((r) => r.role === "admin");
    if (isTargetAdmin) {
      const { count, error: adminCountError } = await supabaseAdmin
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (adminCountError || count == null) {
        throw new Error("Could not verify the administrator count");
      }
      if (count <= 1) throw new Error("At least one administrator must remain");
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


/**
 * Bulk onboarding for an existing institution roster. It updates roles and
 * affiliation for registered ONYX accounts only; it never creates accounts,
 * sends invitations, or promotes anyone to platform admin.
 */
export const bulkOnboardUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { csv: string }) => {
    if (typeof input?.csv !== "string" || !input.csv.trim() || input.csv.length > 2_000_000) {
      throw new Error("Upload or paste a CSV up to 2 MB.");
    }
    return { csv: input.csv };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleCheckError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleCheckError) throw new Error("Could not verify platform administrator permissions");
    if (!isAdmin) throw new Error("Only platform admins can bulk onboard accounts.");

    const inputRows = csvObjects(data.csv);
    if (!inputRows.length) throw new Error("The CSV has no data rows.");
    if (inputRows.length > 500) throw new Error("Import up to 500 accounts at a time.");

    const seen = new Set<string>();
    const skippedRows: { line: number; reason: string }[] = [];
    const rows: {
      line: number;
      email: string;
      role: "student" | "teacher";
      institution: string;
    }[] = [];

    inputRows.forEach((row, index) => {
      const line = index + 2;
      const email = String(row["email"] ?? "").trim().toLowerCase();
      const role = String(row["role"] ?? "").trim().toLowerCase();
      const institution = String(row["institution"] ?? "").trim().slice(0, 160);
      if (!isValidEmail(email)) {
        skippedRows.push({ line, reason: "A valid email is required." });
        return;
      }
      if (role !== "student" && role !== "teacher") {
        skippedRows.push({ line, reason: "Role must be student or teacher. Platform-admin promotion is not supported by CSV." });
        return;
      }
      if (!institution) {
        skippedRows.push({ line, reason: "Institution / department is required." });
        return;
      }
      if (seen.has(email)) {
        skippedRows.push({ line, reason: "Duplicate email in this CSV." });
        return;
      }
      seen.add(email);
      rows.push({ line, email, role, institution });
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const emails = [...new Set(rows.map((row) => row.email))];
    const { data: profiles, error: profilesError } = emails.length
      ? await supabaseAdmin
          .from("profiles")
          .select("id, email, institution")
          .in("email", emails)
      : { data: [], error: null };
    if (profilesError) throw new Error(profilesError.message);

    const profileByEmail = new Map(
      (profiles ?? []).map((profile) => [
        String(profile.email ?? "").trim().toLowerCase(),
        profile,
      ]),
    );
    let updated = 0;

    for (const row of rows) {
      const profile = profileByEmail.get(row.email);
      if (!profile) {
        skippedRows.push({
          line: row.line,
          reason: "No ONYX account exists for this email. Create or invite the account first.",
        });
        continue;
      }

      const { error: affiliationError } = await supabaseAdmin
        .from("profiles")
        .update({ institution: row.institution })
        .eq("id", profile.id);
      if (affiliationError) {
        skippedRows.push({ line: row.line, reason: "Could not save institution / department." });
        continue;
      }

      const { error: roleError } = await context.supabase.rpc("admin_set_user_role", {
        _user_id: profile.id,
        _role: row.role,
      });
      if (roleError) {
        // Best-effort rollback of the affiliation if the role change is rejected.
        await supabaseAdmin
          .from("profiles")
          .update({ institution: profile.institution ?? null })
          .eq("id", profile.id);
        skippedRows.push({ line: row.line, reason: "Role could not be updated; the previous affiliation was restored." });
        continue;
      }
      updated += 1;
    }

    return {
      total: inputRows.length,
      updated,
      skipped: skippedRows.length,
      skippedRows: skippedRows.sort((a, b) => a.line - b.line),
    };
  });


async function requireInstitutionAdmin(client: any, userId: string) {
  const { data, error } = await client.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error("Could not verify platform administrator permissions.");
  if (!data) throw new Error("Only platform admins can manage institutions.");
}

function validateInstitutionId(id: unknown): string {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw new Error("A valid institution is required.");
  }
  return id;
}

async function requireInstitutionTransferSchema(admin: any) {
  const { error } = await admin.from("classes").select("institution_id").limit(1);
  if (!error) return;

  const message = String(error.message ?? "").toLowerCase();
  if (
    message.includes("institution_id") &&
    (
      error.code === "42703" ||
      error.code === "PGRST204" ||
      message.includes("does not exist") ||
      message.includes("schema cache") ||
      message.includes("could not find")
    )
  ) {
    throw new Error(
      "Member removal and transfers are temporarily paused because the active database has not applied the institution transfer-scope migration. Ask Lovable to apply supabase/migrations/20261017100000_institution_transfer_scope_hardening.sql, then retry.",
    );
  }
  throw new Error("Could not verify institution transfer permissions. No membership changes were made.");
}

/** Edit directory details and keep profile affiliation labels in sync with institution renames. */
export const updateInstitutionDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; name: string; code?: string; city?: string }) => {
    const institutionId = validateInstitutionId(input?.institutionId);
    const name = String(input?.name ?? "").trim();
    const code = String(input?.code ?? "").trim();
    const city = String(input?.city ?? "").trim();
    if (!name || name.length > 160) throw new Error("Institution name is required (up to 160 characters).");
    if (code.length > 40) throw new Error("Institution code must be 40 characters or fewer.");
    if (city.length > 100) throw new Error("City must be 100 characters or fewer.");
    return { institutionId, name, code, city };
  })
  .handler(async ({ data, context }) => {
    await requireInstitutionAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: current, error: loadError } = await admin
      .from("institutions").select("id, name, code, city")
      .eq("id", data.institutionId).maybeSingle();
    if (loadError) throw new Error("Could not load this institution.");
    if (!current) throw new Error("This institution no longer exists.");

    const { error: updateError } = await admin.from("institutions")
      .update({ name: data.name, code: data.code || null, city: data.city || null })
      .eq("id", data.institutionId);
    if (updateError) {
      if (updateError.code === "23505") throw new Error("An institution with that name already exists.");
      throw new Error(updateError.message);
    }

    if (current.name !== data.name) {
      const { error: affiliationError } = await admin.from("profiles")
        .update({ institution: data.name }).eq("institution", current.name);
      if (affiliationError) {
        await admin.from("institutions").update({
          name: current.name, code: current.code, city: current.city,
        }).eq("id", data.institutionId);
        throw new Error("Could not update student/staff affiliations; the institution name was restored.");
      }
    }
    return { ok: true, name: data.name };
  });

/** Assign existing ONYX student/teacher accounts. This never changes roles or creates accounts. */
export const assignInstitutionMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; userIds?: string[]; emails?: string[] }) => {
    const institutionId = validateInstitutionId(input?.institutionId);
    const rawUserIds = Array.isArray(input?.userIds) ? input.userIds : [];
    const rawEmails = Array.isArray(input?.emails) ? input.emails : [];
    if (rawUserIds.length > 500 || rawEmails.length > 500) {
      throw new Error("Add up to 500 accounts per batch.");
    }
    const userIds = [
      ...new Set(rawUserIds.filter((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id))),
    ];
    const emails = [
      ...new Set(
        rawEmails
          .map((email) => {
            if (typeof email !== "string") throw new Error("One or more email addresses are invalid.");
            if (email.length > 320) throw new Error("One or more email addresses are invalid.");
            return email.trim().toLowerCase();
          })
          .filter(Boolean),
      ),
    ];
    if (userIds.length + emails.length === 0) throw new Error("Select accounts or provide CSV email addresses.");
    if (userIds.length + emails.length > 500) throw new Error("Add up to 500 accounts per batch.");
    if (emails.some((email) => !isValidEmail(email))) throw new Error("One or more email addresses are invalid.");
    return { institutionId, userIds, emails };
  })
  .handler(async ({ data, context }) => {
    await requireInstitutionAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: institution, error: institutionError } = await admin
      .from("institutions").select("id, name").eq("id", data.institutionId).maybeSingle();
    if (institutionError) throw new Error("Could not load this institution.");
    if (!institution) throw new Error("This institution no longer exists.");

    const profilesById = new Map<string, any>();
    const skippedRows: { email: string; reason: string }[] = [];
    if (data.userIds.length) {
      const { data: found, error } = await admin.from("profiles")
        .select("id, full_name, email, institution, institution_id, is_active").in("id", data.userIds);
      if (error) throw new Error("Could not load selected accounts.");
      for (const profile of found ?? []) profilesById.set(profile.id, profile);
      for (const id of data.userIds) if (!profilesById.has(id)) skippedRows.push({ email: id, reason: "Account not found." });
    }
    if (data.emails.length) {
      const { data: found, error } = await admin.from("profiles")
        .select("id, full_name, email, institution, institution_id, is_active").in("email", data.emails);
      if (error) throw new Error("Could not look up CSV email addresses.");
      const foundEmails = new Set<string>();
      for (const profile of found ?? []) {
        profilesById.set(profile.id, profile);
        foundEmails.add(String(profile.email ?? "").trim().toLowerCase());
      }
      for (const email of data.emails) if (!foundEmails.has(email)) {
        skippedRows.push({ email, reason: "No ONYX account exists for this email. The account must register first." });
      }
    }

    const candidates = [...profilesById.values()];
    if (!candidates.length) return { assigned: 0, skipped: skippedRows.length, skippedRows };
    const { data: roleRows, error: rolesError } = await admin.from("user_roles")
      .select("user_id, role").in("user_id", candidates.map((profile) => profile.id));
    if (rolesError) throw new Error("Could not verify student/staff roles.");
    const rolesByUser = new Map<string, string[]>();
    for (const row of roleRows ?? []) {
      const userRoles = rolesByUser.get(row.user_id) ?? [];
      userRoles.push(row.role);
      rolesByUser.set(row.user_id, userRoles);
    }

    const eligibleIds: string[] = [];
    for (const profile of candidates) {
      const email = String(profile.email ?? profile.id);
      const userRoles = rolesByUser.get(profile.id) ?? [];
      if (userRoles.includes("admin")) skippedRows.push({ email, reason: "Platform-admin accounts cannot be roster members." });
      else if (!userRoles.includes("student") && !userRoles.includes("teacher") && !userRoles.includes("institution_admin")) skippedRows.push({ email, reason: "Account must already have the student, teacher, or institution-admin role." });
      else if (profile.is_active === false) skippedRows.push({ email, reason: "Account is suspended. Reactivate it before assigning it." });
      else if (profile.institution_id === institution.id) skippedRows.push({ email, reason: "Already assigned to this institution." });
      else if (profile.institution_id || String(profile.institution ?? "").trim()) {
        skippedRows.push({ email, reason: "This account already belongs to another institution. Use the explicit Transfer selected action instead." });
      } else eligibleIds.push(profile.id);
    }

    if (eligibleIds.length) {
      const { error } = await admin.from("profiles")
        .update({ institution_id: institution.id }).in("id", eligibleIds);
      if (error) throw new Error("Could not save institution roster: " + error.message);
    }
    return { assigned: eligibleIds.length, skipped: skippedRows.length, skippedRows };
  });

/** Explicit platform-admin-only transfer. Historical academic records are retained;
 * institution/department membership links are cleaned by database triggers. */
export const transferInstitutionMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; userIds: string[] }) => {
    const institutionId = validateInstitutionId(input?.institutionId);
    const userIds = Array.isArray(input?.userIds)
      ? [...new Set(input.userIds.filter((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))]
      : [];
    if (!userIds.length) throw new Error("Select at least one account to transfer.");
    if (userIds.length > 500) throw new Error("Transfer up to 500 accounts per batch.");
    return { institutionId, userIds };
  })
  .handler(async ({ data, context }) => {
    await requireInstitutionAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    await requireInstitutionTransferSchema(admin);

    const { data: institution, error: institutionError } = await admin
      .from("institutions")
      .select("id, name")
      .eq("id", data.institutionId)
      .maybeSingle();
    if (institutionError || !institution) throw new Error("Target institution not found.");
    const { data: institutionRows, error: institutionsError } = await admin
      .from("institutions")
      .select("id, name");
    if (institutionsError) throw new Error("Could not verify current institution assignments.");

    const { data: profiles, error: profilesError } = await admin
      .from("profiles")
      .select("id, full_name, email, institution, institution_id, is_active")
      .in("id", data.userIds);
    if (profilesError) throw new Error("Could not load the selected accounts.");

    type TransferProfile = { id: string; full_name: string; email: string | null; institution: string | null; institution_id: string | null; is_active: boolean | null };
    const profilesById = new Map<string, TransferProfile>((profiles ?? []).map((profile: TransferProfile) => [profile.id, profile]));
    const skippedRows: { email: string; reason: string }[] = [];
    for (const id of data.userIds) {
      if (!profilesById.has(id)) skippedRows.push({ email: id, reason: "Account not found." });
    }

    const foundProfiles = [...profilesById.values()];
    const { data: roleRows, error: rolesError } = foundProfiles.length
      ? await admin.from("user_roles")
          .select("user_id, role")
          .in("user_id", foundProfiles.map((profile: any) => profile.id))
      : { data: [], error: null };
    if (rolesError) throw new Error("Could not verify account roles.");

    const rolesByUser = new Map<string, string[]>();
    for (const row of roleRows ?? []) {
      const roles = rolesByUser.get(row.user_id) ?? [];
      roles.push(String(row.role));
      rolesByUser.set(row.user_id, roles);
    }

    const eligibleIds: string[] = [];
    for (const profile of foundProfiles) {
      const email = String(profile.email ?? profile.id);
      const roles = rolesByUser.get(profile.id) ?? [];
      if (roles.includes("admin")) {
        skippedRows.push({ email, reason: "Platform-admin accounts cannot be transferred as institution members." });
      } else if (!roles.includes("student") && !roles.includes("teacher") && !roles.includes("institution_admin")) {
        skippedRows.push({ email, reason: "Account must already have a student, teacher or institution-admin role." });
      } else if (profile.is_active === false) {
        skippedRows.push({ email, reason: "Account is suspended. Reactivate it before transferring." });
      } else {
        const institutionLabel = String(profile.institution ?? "").trim().toLowerCase();
        const resolvedInstitutionId = profile.institution_id ?? (institutionRows ?? []).find(
          (item: any) => String(item.name ?? "").trim().toLowerCase() === institutionLabel,
        )?.id ?? null;
        if (resolvedInstitutionId === institution.id) {
          skippedRows.push({ email, reason: "Already belongs to the target institution." });
        } else if (!resolvedInstitutionId && !institutionLabel) {
          skippedRows.push({ email, reason: "This account is not assigned to an institution. Use Add selected instead." });
        } else if (!resolvedInstitutionId) {
          skippedRows.push({ email, reason: "This account has an unknown legacy institution label. Repair its institution assignment before transferring." });
        } else {
          // Updating the institution_id (including for recognized legacy labels)
          // fires the cleanup triggers that revoke old department/class access.
          eligibleIds.push(profile.id);
        }
      }
    }

    if (eligibleIds.length) {
      const { data: changed, error: transferError } = await admin
        .from("profiles")
        .update({ institution_id: institution.id })
        .in("id", eligibleIds)
        .select("id");
      if (transferError) throw new Error("Could not transfer institution members: " + transferError.message);
      const transferred = new Set((changed ?? []).map((profile: any) => profile.id));
      for (const id of eligibleIds) {
        if (!transferred.has(id)) skippedRows.push({ email: id, reason: "The account could not be transferred." });
      }
      return { assigned: transferred.size, skipped: skippedRows.length, skippedRows };
    }

    return { assigned: 0, skipped: skippedRows.length, skippedRows };
  });

export type StudentOnboardingRowResult = {
  line: number;
  email: string;
  status: "invited" | "assigned" | "already_assigned" | "skipped" | "invite_failed" | "setup_failed";
  message: string;
};

export type StudentOnboardingResult = {
  total: number;
  invited: number;
  assignedExisting: number;
  alreadyAssigned: number;
  inviteFailed: number;
  setupFailed: number;
  skipped: number;
  rows: StudentOnboardingRowResult[];
};

/**
 * Create or attach institution roster accounts from a CSV and send invitations.
 * Platform admins may appoint student, teacher, or institution-admin roles;
 * institution admins may only onboard students and teachers in their own institution.
 * Platform admins may explicitly set a mismatched existing account role through the CSV role column;
 * institution admins can only attach existing accounts whose role already matches. Global admins are protected.
 */
export const bulkCreateInstitutionStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; csv: string; redirectTo: string }) => {
    const institutionId = validateInstitutionId(input?.institutionId);
    if (typeof input?.csv !== "string" || !input.csv.trim() || input.csv.length > 2_000_000) {
      throw new Error("Upload or paste a CSV up to 2 MB.");
    }
    let redirectUrl: URL;
    try {
      redirectUrl = new URL(String(input?.redirectTo ?? ""));
    } catch {
      throw new Error("A valid ONYX password-setup redirect is required.");
    }
    const localDevelopment = redirectUrl.hostname === "localhost" || redirectUrl.hostname === "127.0.0.1";
    if (
      redirectUrl.pathname !== "/reset-password" ||
      redirectUrl.search ||
      redirectUrl.hash ||
      redirectUrl.username ||
      redirectUrl.password ||
      (redirectUrl.protocol !== "https:" && !(localDevelopment && redirectUrl.protocol === "http:"))
    ) {
      throw new Error("Invitations must redirect to the ONYX /reset-password page over HTTPS.");
    }
    return { institutionId, csv: input.csv, redirectTo: redirectUrl.toString() };
  })
  .handler(async ({ data, context }): Promise<StudentOnboardingResult> => {
    const { data: isPlatformAdmin, error: platformRoleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (platformRoleError) throw new Error("Could not verify platform-administrator permissions.");
    const { data: isInstitutionAdmin, error: institutionRoleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "institution_admin",
    });
    if (institutionRoleError) throw new Error("Could not verify institution-administrator permissions.");
    if (!isPlatformAdmin && !isInstitutionAdmin) {
      throw new Error("Only platform or institution administrators can run roster onboarding.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: institution, error: institutionError } = await admin
      .from("institutions")
      .select("id, name")
      .eq("id", data.institutionId)
      .maybeSingle();
    if (institutionError) throw new Error("Could not load the selected institution.");
    if (!institution) throw new Error("This institution no longer exists.");
    if (isInstitutionAdmin && !isPlatformAdmin) {
      const { data: inScope, error: scopeError } = await context.supabase.rpc("is_institution_admin", {
        _institution_id: data.institutionId,
      });
      if (scopeError) throw new Error("Could not verify institution scope.");
      if (!inScope) throw new Error("You can only onboard accounts for your own institution.");
    }

    const configuredAppUrl = (process.env["ONYX_APP_URL"] || "https://onyxedu.lovable.app").trim();
    let trustedOrigin: string;
    try {
      trustedOrigin = new URL(configuredAppUrl).origin;
    } catch {
      throw new Error("ONYX_APP_URL must be a valid HTTPS application URL.");
    }
    const requestedOrigin = new URL(data.redirectTo).origin;
    const isLocalDevelopmentOrigin =
      process.env["NODE_ENV"] === "development" &&
      (requestedOrigin.startsWith("http://localhost:") || requestedOrigin.startsWith("http://127.0.0.1:"));
    // An invitation link must only ever lead to the trusted application. If the request came
    // from another address (for example the editor preview or an old domain), the invitation
    // goes to the trusted application instead of failing, so it can never point anywhere else.
    const inviteRedirectTo =
      requestedOrigin === trustedOrigin || isLocalDevelopmentOrigin
        ? data.redirectTo
        : new URL("/reset-password", trustedOrigin).toString();

    const inputRows = csvObjects(data.csv);
    if (!inputRows.length) throw new Error("The CSV must contain a header row and at least one roster row.");
    if (inputRows.length > 500) throw new Error("Import up to 500 roster rows per batch.");

    const rows: Array<{ line: number; email: string; fullName: string; role: "student" | "teacher" | "institution_admin" }> = [];
    const outcomes: StudentOnboardingRowResult[] = [];
    const seen = new Set<string>();

    inputRows.forEach((row, index) => {
      const line = index + 2;
      const email = String(row["email"] ?? "").trim().toLowerCase();
      const fullName = String(row["full_name"] ?? row["name"] ?? "").trim().replace(/\s+/g, " ");
      const role = String(row["role"] ?? "").trim().toLowerCase();
      if (!isValidEmail(email)) {
        outcomes.push({ line, email: email || "—", status: "skipped", message: "A valid email address is required." });
        return;
      }
      if (!fullName || fullName.length > 100) {
        outcomes.push({ line, email, status: "skipped", message: "A full_name is required (maximum 100 characters)." });
        return;
      }
      if (role !== "student" && role !== "teacher" && role !== "institution_admin") {
        outcomes.push({ line, email, status: "skipped", message: "Role must be student, teacher, or institution_admin." });
        return;
      }
      if (!isPlatformAdmin && role === "institution_admin") {
        outcomes.push({ line, email, status: "skipped", message: "Only the platform administrator can appoint institution administrators." });
        return;
      }
      if (seen.has(email)) {
        outcomes.push({ line, email, status: "skipped", message: "Duplicate email in this CSV; the first row is kept." });
        return;
      }
      seen.add(email);
      rows.push({ line, email, fullName, role });
    });

    const emailList = rows.map((row) => row.email);
    const { data: profiles, error: profilesError } = emailList.length
      ? await admin
          .from("profiles")
          .select("id, full_name, email, institution, institution_id, is_active, role_confirmed_at")
          .in("email", emailList)
      : { data: [], error: null };
    if (profilesError) throw new Error("Could not check existing ONYX accounts.");

    const profileByEmail = new Map<string, any>(
      (profiles ?? []).map((profile: any) => [String(profile.email ?? "").trim().toLowerCase(), profile]),
    );
    const existingProfiles = [...profileByEmail.values()];
    const rolesByUser = new Map<string, string[]>();
    if (existingProfiles.length) {
      const { data: roleRows, error: roleError } = await admin
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", existingProfiles.map((profile: any) => profile.id));
      if (roleError) throw new Error("Could not verify existing account roles.");
      for (const roleRow of roleRows ?? []) {
        const list = rolesByUser.get(roleRow.user_id) ?? [];
        list.push(String(roleRow.role));
        rolesByUser.set(roleRow.user_id, list);
      }
    }

    const normalizedInstitution = String(institution.name).trim().toLowerCase();
    const now = new Date().toISOString();

    const attachExistingMember = async (
      row: { line: number; email: string; fullName: string; role: "student" | "teacher" | "institution_admin" },
      profile: any,
      invitePreviouslyFailed = false,
    ): Promise<void> => {
      const userRoles = rolesByUser.get(profile.id) ?? [];
      const roleChanged = !userRoles.includes(row.role);
      const currentInstitution = String(profile.institution ?? "").trim();
      const currentInstitutionId = typeof profile.institution_id === "string" ? profile.institution_id : null;
      const alreadyInTargetInstitution = currentInstitutionId === institution.id ||
        (!currentInstitutionId && currentInstitution.toLowerCase() === normalizedInstitution);
      if (userRoles.includes("admin")) {
        outcomes.push({ line: row.line, email: row.email, status: "skipped", message: "Platform-admin accounts can never be assigned or changed by the institution CSV." });
        return;
      }
      if (profile.is_active === false) {
        outcomes.push({ line: row.line, email: row.email, status: "skipped", message: "The existing account is suspended. Reactivate it before onboarding." });
        return;
      }
      if ((currentInstitutionId && currentInstitutionId !== institution.id) ||
          (!currentInstitutionId && currentInstitution && currentInstitution.toLowerCase() !== normalizedInstitution)) {
        outcomes.push({ line: row.line, email: row.email, status: "skipped", message: "The existing account is affiliated with a different institution. Use the explicit Transfer selected action; this import does not transfer members." });
        return;
      }
      if (userRoles.length && !userRoles.includes(row.role) && !isPlatformAdmin) {
        outcomes.push({
          line: row.line, email: row.email, status: "skipped",
          message: `Existing role is ${userRoles.join(", ")}; this import requests ${row.role}. Only the platform administrator may explicitly change an existing account's role through the role column.`,
        });
        return;
      }
      if (!isPlatformAdmin && row.role === "institution_admin" && !userRoles.includes("institution_admin")) {
        outcomes.push({ line: row.line, email: row.email, status: "skipped", message: "Only the platform administrator can appoint institution administrators." });
        return;
      }

      if (!userRoles.includes(row.role)) {
        if (!isPlatformAdmin) {
          outcomes.push({ line: row.line, email: row.email, status: "skipped", message: "An existing account without a confirmed role must finish its normal signup first." });
          return;
        }
        const { error: setRoleError } = await context.supabase.rpc("admin_set_user_role", {
          _user_id: profile.id,
          _role: row.role,
        });
        if (setRoleError) {
          outcomes.push({ line: row.line, email: row.email, status: "setup_failed", message: `Could not assign the ${row.role} role: ` + setRoleError.message });
          return;
        }
      }

      const updates: Record<string, unknown> = {
        institution_id: institution.id,
        role: row.role,
        role_confirmed_at: profile.role_confirmed_at ?? now,
      };
      if (!String(profile.full_name ?? "").trim()) updates["full_name"] = row.fullName;
      const { error: updateError } = await admin.from("profiles").update(updates).eq("id", profile.id);
      if (updateError) {
        outcomes.push({ line: row.line, email: row.email, status: "setup_failed", message: "The role is set, but institution affiliation could not be saved: " + updateError.message });
        return;
      }

      if (invitePreviouslyFailed) {
        outcomes.push({
          line: row.line, email: row.email, status: "invite_failed",
          message: "The account exists and has been attached, but invitation email delivery failed. Check custom SMTP and arrange an invitation resend.",
        });
      } else if (roleChanged) {
        outcomes.push({
          line: row.line, email: row.email, status: "assigned",
          message: `Existing account role updated to ${row.role.replace("_", " ")} and attached to the institution; its password was not changed.`,
        });
      } else if (alreadyInTargetInstitution) {
        outcomes.push({ line: row.line, email: row.email, status: "already_assigned", message: `This ${row.role.replace("_", " ")} was already assigned to the institution.` });
      } else {
        outcomes.push({ line: row.line, email: row.email, status: "assigned", message: `Existing ${row.role.replace("_", " ")} account attached to the institution; no password was changed.` });
      }
    };

    for (const row of rows) {
      const profile = profileByEmail.get(row.email);
      if (profile) {
        await attachExistingMember(row, profile);
        continue;
      }

      const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(row.email, {
        data: {
          full_name: row.fullName,
          role: row.role,
          institution: institution.name,
        },
        redirectTo: inviteRedirectTo,
      });

      if (inviteError || !inviteData?.user?.id) {
        // Auth can create the pending account before email delivery reports a
        // failure. Detect that partial success so the next step is not hidden.
        const { data: partialProfile } = await admin
          .from("profiles")
          .select("id, full_name, email, institution, is_active, role_confirmed_at")
          .eq("email", row.email)
          .maybeSingle();
        if (partialProfile && partialProfile.role_confirmed_at == null) {
          // A just-created invitation may leave a profile behind when mail delivery
          // fails. Complete its server-assigned role, but clearly report that the
          // recipient still needs a valid invitation link to authenticate.
          const { error: clearPartialRolesError } = await admin.from("user_roles").delete().eq("user_id", partialProfile.id);
          const { error: partialRoleError } = clearPartialRolesError
            ? { error: clearPartialRolesError }
            : await admin.from("user_roles").insert({ user_id: partialProfile.id, role: row.role });
          const { error: partialProfileError } = await admin.from("profiles").update({
            full_name: row.fullName,
            email: row.email,
            institution: institution.name,
            role: row.role,
            role_confirmed_at: now,
          }).eq("id", partialProfile.id);
          if (partialRoleError || partialProfileError) {
            outcomes.push({
              line: row.line,
              email: row.email,
              status: "setup_failed",
              message: "A pending account exists, but its role or institution setup could not be completed. Role error: " +
                (partialRoleError?.message || "none") + "; profile error: " + (partialProfileError?.message || "none"),
            });
          } else {
            outcomes.push({
              line: row.line,
              email: row.email,
              status: "invite_failed",
              message: "The pending account was created and correctly assigned, but the invitation email failed. Check SMTP and resend the invitation before the student/staff member signs in.",
            });
          }
        } else if (partialProfile) {
          if (!rolesByUser.has(partialProfile.id)) {
            const { data: partialRoles } = await admin
              .from("user_roles").select("user_id, role").eq("user_id", partialProfile.id);
            for (const roleRow of partialRoles ?? []) {
              const list = rolesByUser.get(roleRow.user_id) ?? [];
              list.push(String(roleRow.role));
              rolesByUser.set(roleRow.user_id, list);
            }
          }
          await attachExistingMember(row, partialProfile, true);
        } else {
          outcomes.push({
            line: row.line,
            email: row.email,
            status: "invite_failed",
            message: "Could not create and invite this account: " + (inviteError?.message || "No user was returned.") + " Check email delivery settings before retrying.",
          });
        }
        continue;
      }

      const userId = inviteData.user.id;
      const { error: clearRolesError } = await admin.from("user_roles").delete().eq("user_id", userId);
      const { error: studentRoleError } = clearRolesError
        ? { error: clearRolesError }
        : await admin.from("user_roles").insert({ user_id: userId, role: row.role });
      const { error: profileError } = await admin.from("profiles").upsert(
        {
          id: userId,
          full_name: row.fullName,
          email: row.email,
          institution: institution.name,
          role: row.role,
          role_confirmed_at: now,
        },
        { onConflict: "id" },
      );

      if (studentRoleError || profileError) {
        outcomes.push({
          line: row.line,
          email: row.email,
          status: "setup_failed",
          message: "The invitation was sent, but ONYX could not finish setting up the account. Role error: " +
            (studentRoleError?.message || "none") + "; profile error: " + (profileError?.message || "none"),
        });
      } else {
        outcomes.push({
          line: row.line,
          email: row.email,
          status: "invited",
          message: `${row.role.replace("_", " ")} account created and invitation sent. The recipient sets their own password from the email.`,
        });
      }
    }

    const count = (status: StudentOnboardingRowResult["status"]) =>
      outcomes.filter((row) => row.status === status).length;
    return {
      total: inputRows.length,
      invited: count("invited"),
      assignedExisting: count("assigned"),
      alreadyAssigned: count("already_assigned"),
      inviteFailed: count("invite_failed"),
      setupFailed: count("setup_failed"),
      skipped: count("skipped"),
      rows: outcomes.sort((a, b) => a.line - b.line),
    };
  });

/** Remove a person from an institution while preserving their ONYX account and work. */
export const removeInstitutionMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; userId: string }) => ({
    institutionId: validateInstitutionId(input?.institutionId),
    userId: validateInstitutionId(input?.userId),
  }))
  .handler(async ({ data, context }) => {
    await requireInstitutionAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    await requireInstitutionTransferSchema(admin);
    const { data: institution, error: loadError } = await admin
      .from("institutions").select("id, name").eq("id", data.institutionId).maybeSingle();
    if (loadError || !institution) throw new Error("Institution not found.");

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, institution, institution_id")
      .eq("id", data.userId)
      .maybeSingle();
    if (profileError || !profile) throw new Error("Account not found.");

    const legacyMatches = !profile.institution_id &&
      String(profile.institution ?? "").trim().toLowerCase() === String(institution.name).trim().toLowerCase();
    if (profile.institution_id !== institution.id && !legacyMatches) {
      throw new Error("This account is no longer assigned to the selected institution.");
    }

    const { data: changed, error } = await admin.from("profiles")
      .update({ institution_id: null, institution: null })
      .eq("id", data.userId)
      .select("id");
    if (error) throw new Error("Could not remove this member: " + error.message);
    if (!changed?.length) throw new Error("This account could not be removed.");
    return { ok: true };
  });

/** Delete only the directory record and matching affiliation labels; never delete accounts or class work. */
export const deleteInstitution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string }) => ({
    institutionId: validateInstitutionId(input?.institutionId),
  }))
  .handler(async ({ data, context }) => {
    await requireInstitutionAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: institution, error: loadError } = await admin
      .from("institutions").select("id, name").eq("id", data.institutionId).maybeSingle();
    if (loadError) throw new Error("Could not load this institution.");
    if (!institution) throw new Error("This institution no longer exists.");

    const { data: cleared, error: clearError } = await admin.from("profiles")
      .update({ institution: null }).eq("institution", institution.name).select("id");
    if (clearError) throw new Error("Could not clear member affiliations. Institution was not deleted.");
    const clearedIds = (cleared ?? []).map((profile: { id: string }) => profile.id);
    const { error: deleteError } = await admin.from("institutions").delete().eq("id", data.institutionId);
    if (deleteError) {
      if (clearedIds.length) await admin.from("profiles").update({ institution: institution.name }).in("id", clearedIds);
      throw new Error("Could not delete institution: " + deleteError.message);
    }
    return { ok: true, clearedMembers: clearedIds.length };
  });


/**
 * Platform admin only: appoint an institution admin and return a one-time sign-in link to share
 * directly, so appointing someone never depends on the app being able to send email.
 * New people get an invitation link; existing accounts get a password-setup link.
 */
export const createInstitutionAdminAccessLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { institutionId: string; email: string; fullName: string }) => {
    const email = String(input?.email ?? "").trim().toLowerCase();
    const fullName = String(input?.fullName ?? "").trim();
    if (!isValidEmail(email)) throw new Error("Enter a valid email address.");
    if (!fullName || fullName.length > 100) throw new Error("Enter the administrator's name.");
    return { institutionId: validateInstitutionId(input?.institutionId), email, fullName };
  })
  .handler(async ({ data, context }): Promise<{ link: string; existingAccount: boolean }> => {
    const { data: isPlatformAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error("Could not verify platform-administrator permissions.");
    if (!isPlatformAdmin) throw new Error("Only the platform administrator can appoint institution admins.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: institution, error: institutionError } = await admin
      .from("institutions").select("id, name").eq("id", data.institutionId).maybeSingle();
    if (institutionError || !institution) throw new Error("Institution not found.");

    let trustedOrigin: string;
    try {
      trustedOrigin = new URL((process.env["ONYX_APP_URL"] || "https://onyxedu.lovable.app").trim()).origin;
    } catch {
      throw new Error("ONYX_APP_URL must be a valid HTTPS application URL.");
    }
    const redirectTo = new URL("/reset-password", trustedOrigin).toString();
    const now = new Date().toISOString();

    const { data: profile } = await admin
      .from("profiles").select("id, full_name, role_confirmed_at").eq("email", data.email).maybeSingle();

    if (profile) {
      const { data: account, error: accountError } = await admin.auth.admin.getUserById(profile.id);
      if (accountError || !hasVerifiedInvitationEmail(account?.user, data.email)) {
        throw new Error("This account must verify ownership of its email before it can become an institution administrator.");
      }
      const { data: existingRoles } = await admin.from("user_roles").select("role").eq("user_id", profile.id);
      if ((existingRoles ?? []).some((r: { role: string }) => r.role === "admin")) {
        throw new Error("That account is a platform administrator and cannot be made an institution admin.");
      }
      const { error: setRoleError } = await context.supabase.rpc("admin_set_user_role", {
        _user_id: profile.id,
        _role: "institution_admin",
      });
      if (setRoleError) throw new Error("Could not assign the institution admin role: " + setRoleError.message);
      const { error: updateError } = await admin.from("profiles").update({
        institution: institution.name,
        role: "institution_admin",
        role_confirmed_at: profile.role_confirmed_at ?? now,
      }).eq("id", profile.id);
      if (updateError) throw new Error("The role is set, but the institution could not be saved: " + updateError.message);

      // Existing accounts: send the password-reset email to the account owner; never hand a reset link to the admin.
      const { error: resetError } = await admin.auth.resetPasswordForEmail(data.email, { redirectTo });
      if (resetError) throw new Error("The role is set, but the sign-in email could not be sent: " + resetError.message);
      return { link: "", existingAccount: true };
    }

    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "invite",
      email: data.email,
      options: {
        data: { full_name: data.fullName, role: "institution_admin", institution: institution.name },
        redirectTo,
      },
    });
    const link = linkData?.properties?.action_link as string | undefined;
    const userId = linkData?.user?.id as string | undefined;
    if (linkError || !link || !userId) throw new Error("Could not create the invitation link: " + (linkError?.message ?? "no link returned"));

    const { error: clearError } = await admin.from("user_roles").delete().eq("user_id", userId);
    const { error: roleInsertError } = clearError
      ? { error: clearError }
      : await admin.from("user_roles").insert({ user_id: userId, role: "institution_admin" });
    const { error: profileError } = await admin.from("profiles").upsert(
      { id: userId, full_name: data.fullName, email: data.email, institution: institution.name, role: "institution_admin", role_confirmed_at: now },
      { onConflict: "id" },
    );
    if (roleInsertError || profileError) {
      throw new Error("The account was created, but setup did not finish: " + (roleInsertError?.message ?? profileError?.message));
    }
    return { link, existingAccount: false };
  });
