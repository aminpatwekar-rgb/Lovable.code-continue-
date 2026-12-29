import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getUserById: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: mocks.from,
    auth: { admin: { getUserById: mocks.getUserById } },
  },
}));

import { resolveAuthorizedImportContext } from "./class-student-import.server";

const email = "student@example.test";
const profile = {
  id: "student",
  email,
  full_name: "Student",
  institution_id: "institution",
  is_active: true,
};

function setup() {
  mocks.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "is_class_teacher" ||
      name === "is_institution_admin" ||
      name === "enforce_csv_import_feature",
    error: null,
  }));
  mocks.from.mockImplementation((table: string) => {
    const query: Record<string, unknown> = {
      select: () => query,
      eq: () => query,
      in: async () => ({
        data:
          table === "profiles"
            ? [profile]
            : table === "user_roles"
              ? [{ user_id: "student", role: "student" }]
              : [],
        error: null,
      }),
      maybeSingle: async () => ({
        data:
          table === "classes"
            ? {
                id: "class",
                teacher_id: "teacher",
                archived: false,
                institution_id: "institution",
                department_id: null,
              }
            : { id: "teacher", institution_id: "institution", is_active: true },
        error: null,
      }),
    };
    return query;
  });
}

describe("class roster email verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setup();
  });

  it("excludes an unverified Microsoft email match", async () => {
    mocks.getUserById.mockResolvedValue({
      data: {
        user: {
          email,
          email_confirmed_at: "confirmed",
          identities: [{ provider: "azure", identity_data: { email_verified: false } }],
        },
      },
      error: null,
    });
    const result = await resolveAuthorizedImportContext({
      supabase: { rpc: mocks.rpc } as never,
      userId: "teacher",
      classId: "class",
      emails: [email],
    });
    expect(result.eligibleByEmail.size).toBe(0);
    expect(mocks.getUserById).toHaveBeenCalledWith("student");
  });

  it("fails closed when account verification cannot be loaded", async () => {
    mocks.getUserById.mockResolvedValue({ data: null, error: { message: "Unavailable" } });
    const result = await resolveAuthorizedImportContext({
      supabase: { rpc: mocks.rpc } as never,
      userId: "teacher",
      classId: "class",
      emails: [email],
    });
    expect(result.eligibleByEmail.size).toBe(0);
  });

  it("keeps a confirmed matching account eligible", async () => {
    mocks.getUserById.mockResolvedValue({
      data: { user: { email, email_confirmed_at: "confirmed" } },
      error: null,
    });
    const result = await resolveAuthorizedImportContext({
      supabase: { rpc: mocks.rpc } as never,
      userId: "teacher",
      classId: "class",
      emails: [email],
    });
    expect(result.eligibleByEmail.get(email)).toEqual({
      id: "student",
      email,
      full_name: "Student",
    });
  });
});
