import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(), from: vi.fn(), getUserById: vi.fn(), invite: vi.fn(), write: vi.fn(),
  existing: true, lookupCount: 0,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({
        data: input.data, context: { userId: "platform-admin", supabase: { rpc: mocks.rpc } },
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: mocks.from,
    auth: { admin: { getUserById: mocks.getUserById, inviteUserByEmail: mocks.invite } },
  },
}));
import { assignInstitutionMembers, bulkCreateInstitutionStudents, bulkOnboardUsers } from "./admin.functions";

const email = "member@example.test";
const profile = { id: "member", email, full_name: "Member", institution: null, institution_id: null, is_active: true, role_confirmed_at: null };
const roster = { institutionId: "institution", csv: `email,full_name,role\n${email},Member,teacher`, redirectTo: "https://onyxedu.lovable.app/reset-password" };

describe("email-matched institution roster ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.existing = true;
    mocks.lookupCount = 0;
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.getUserById.mockResolvedValue({ data: { user: { email, email_confirmed_at: "confirmed" } }, error: null });
    mocks.from.mockImplementation((table: string) => {
      const data = table === "profiles" ? (mocks.existing ? [profile] : []) : [];
      const chain = {
        data, error: null,
        select: () => chain, eq: () => chain, in: () => chain,
        update: (value: unknown) => { mocks.write(value); return chain; },
        insert: (value: unknown) => { mocks.write(value); return chain; },
        delete: () => { mocks.write("delete"); return chain; },
        upsert: (value: unknown) => { mocks.write(value); return chain; },
        maybeSingle: async () => ({ data: table === "institutions" ? { id: "institution", name: "Institute" } : profile, error: null }),
      };
      if (table === "profiles") {
        mocks.lookupCount += 1;
        if (mocks.lookupCount > 1) mocks.existing = true;
      }
      return chain;
    });
  });

  it.each([
    { email, email_confirmed_at: null },
    { email: "different@example.test", email_confirmed_at: "confirmed" },
    { email, email_confirmed_at: "confirmed", identities: [{ provider: "azure", identity_data: { email_verified: false } }] },
  ])("skips unproven existing accounts before any role or affiliation write: %j", async (user) => {
    mocks.getUserById.mockResolvedValue({ data: { user }, error: null });
    const result = await bulkCreateInstitutionStudents({ data: roster });
    expect(result.skipped).toBe(1);
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalledWith("admin_set_user_role", expect.anything());
    expect(mocks.invite).not.toHaveBeenCalled();
  });

  it("fails closed when account verification cannot be loaded", async () => {
    mocks.getUserById.mockResolvedValue({ data: null, error: { message: "Unavailable" } });
    expect((await bulkCreateInstitutionStudents({ data: roster })).skipped).toBe(1);
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("assigns a confirmed matching account", async () => {
    expect((await bulkCreateInstitutionStudents({ data: roster })).assignedExisting).toBe(1);
    expect(mocks.rpc).toHaveBeenCalledWith("admin_set_user_role", { _user_id: "member", _role: "teacher" });
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ institution_id: "institution" }));
  });

  it("does not turn an invitation failure into unverified role assignment", async () => {
    mocks.existing = false;
    mocks.invite.mockResolvedValue({ data: null, error: { message: "Already registered" } });
    mocks.getUserById.mockResolvedValue({ data: { user: { email, email_confirmed_at: null } }, error: null });
    expect((await bulkCreateInstitutionStudents({ data: roster })).skipped).toBe(1);
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalledWith("admin_set_user_role", expect.anything());
  });

  it("preserves successful new-account invitations", async () => {
    mocks.existing = false;
    mocks.invite.mockResolvedValue({ data: { user: { id: "new-member" } }, error: null });
    expect((await bulkCreateInstitutionStudents({ data: roster })).invited).toBe(1);
    expect(mocks.invite).toHaveBeenCalledWith(email, expect.anything());
    expect(mocks.write).toHaveBeenCalledWith({ user_id: "new-member", role: "teacher" });
  });

  it("protects the other bulk onboarding entry point", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email } }, error: null });
    const result = await bulkOnboardUsers({ data: { csv: `email,role,institution\n${email},teacher,Institute` } });
    expect(result.updated).toBe(0);
    expect(result.skipped).toBe(1);
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("protects email-based assignment even when the same account is also selected by id", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email } }, error: null });
    const result = await assignInstitutionMembers({ data: { institutionId: "institution", userIds: ["member"], emails: [email] } });
    expect(result.assigned).toBe(0);
    expect(result.skipped).toBe(1);
    expect(mocks.write).not.toHaveBeenCalled();
  });
});