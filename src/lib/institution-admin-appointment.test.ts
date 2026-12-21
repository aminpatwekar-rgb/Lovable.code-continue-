import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), getUserById: vi.fn(), reset: vi.fn(), update: vi.fn(), profile: vi.fn(), generateLink: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({
        data: input.data,
        context: { userId: "platform-admin", supabase: { rpc: mocks.rpc } },
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: mocks.from,
    auth: { admin: { getUserById: mocks.getUserById, generateLink: mocks.generateLink }, resetPasswordForEmail: mocks.reset },
  },
}));
import { createInstitutionAdminAccessLink } from "./admin.functions";

describe("existing-account institution administrator appointment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.profile.mockReturnValue({ id: "recipient", role_confirmed_at: null });
    mocks.from.mockImplementation((table: string) => {
      const chain = {
        data: [],
        error: null,
        select: () => chain,
        eq: () => chain,
        update: (value: unknown) => { mocks.update(value); return chain; },
        delete: () => chain,
        insert: () => chain,
        upsert: () => chain,
        maybeSingle: async () => ({ data: table === "institutions" ? { id: "institution", name: "Institute" } : mocks.profile(), error: null }),
      };
      return chain;
    });
  });
  it("refuses unconfirmed email before any role assignment or email", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email: "owner@example.test", email_confirmed_at: null } } });
    await expect(createInstitutionAdminAccessLink({ data: { institutionId: "institution", email: "owner@example.test", fullName: "Owner" } })).rejects.toThrow("verify ownership");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("has_role", expect.anything());
    expect(mocks.reset).not.toHaveBeenCalled();
  });
  it("refuses unproven Microsoft email before any role assignment", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email: "owner@example.test", email_confirmed_at: "confirmed", identities: [{ provider: "azure", identity_data: { email_verified: false } }] } } });
    await expect(createInstitutionAdminAccessLink({ data: { institutionId: "institution", email: "owner@example.test", fullName: "Owner" } })).rejects.toThrow("verify ownership");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.reset).not.toHaveBeenCalled();
  });
  it("appoints a verified existing account without initiating password recovery", async () => {
    mocks.getUserById.mockResolvedValue({ data: { user: { email: "owner@example.test", email_confirmed_at: "confirmed" } } });
    await expect(createInstitutionAdminAccessLink({ data: { institutionId: "institution", email: "owner@example.test", fullName: "Owner" } })).resolves.toEqual({ link: "", existingAccount: true });
    expect(mocks.rpc).toHaveBeenCalledWith("admin_set_user_role", { _user_id: "recipient", _role: "institution_admin" });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ role: "institution_admin", institution: "Institute" }));
    expect(mocks.reset).not.toHaveBeenCalled();
    expect(mocks.generateLink).not.toHaveBeenCalled();
  });
  it("retains invitation links for new accounts without sending a reset email", async () => {
    mocks.profile.mockReturnValue(null);
    mocks.generateLink.mockResolvedValue({ data: { properties: { action_link: "https://example.test/invite" }, user: { id: "new-recipient" } }, error: null });
    await expect(createInstitutionAdminAccessLink({ data: { institutionId: "institution", email: "owner@example.test", fullName: "Owner" } })).resolves.toEqual({ link: "https://example.test/invite", existingAccount: false });
    expect(mocks.generateLink).toHaveBeenCalledWith(expect.objectContaining({ type: "invite", email: "owner@example.test" }));
    expect(mocks.reset).not.toHaveBeenCalled();
  });
  it("rejects non-administrators before any account or email action", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(createInstitutionAdminAccessLink({ data: { institutionId: "institution", email: "owner@example.test", fullName: "Owner" } })).rejects.toThrow("Only the platform administrator");
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.reset).not.toHaveBeenCalled();
    expect(mocks.generateLink).not.toHaveBeenCalled();
  });
});