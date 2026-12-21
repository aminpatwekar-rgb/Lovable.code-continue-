import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), getUserById: vi.fn(), reset: vi.fn() }));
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
    auth: { admin: { getUserById: mocks.getUserById }, resetPasswordForEmail: mocks.reset },
  },
}));
import { createInstitutionAdminAccessLink } from "./admin.functions";

describe("existing-account institution administrator appointment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.from.mockImplementation((table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: table === "institutions" ? { id: "institution", name: "Institute" } : { id: "recipient", role_confirmed_at: null }, error: null }),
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
});