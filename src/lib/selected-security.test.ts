import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  razorpay: vi.fn(),
  sendEmail: vi.fn(),
}));

// Execute the real handlers with isolated dependencies, never with live payments
// or emails. Production authentication remains enforced by the real middleware.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (input: unknown) => unknown = (input) => input;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      validator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler: (fn: (input: unknown) => unknown) => (input?: { data?: unknown }) =>
        fn({
          data: validate(input?.data),
          context: {
            userId: "00000000-0000-4000-8000-000000000001",
            supabase: { rpc: mocks.rpc, from: mocks.from },
          },
        }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: mocks.rpc, from: mocks.from },
}));
vi.mock("@/lib/billing/razorpay.server", () => ({
  razorpay: mocks.razorpay,
  razorpayEnv: () => ({ mode: "direct", keyId: "test-key" }),
}));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: mocks.sendEmail }));

import { createTestOrder } from "./razorpay-test.functions";
import { getPlanSummary } from "./onyx.features.functions";
import { emailAssignmentPosted } from "./notify-email.functions";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "has_role" || name === "is_class_teacher"
        ? true
        : name === "current_plan_code"
          ? "spark"
          : 0,
    error: null,
  }));
});

describe("selected security fixes", () => {
  it("always creates exactly a ₹1 provider test order", async () => {
    mocks.razorpay.mockResolvedValue({ id: "order_test", amount: 100, currency: "INR" });
    await createTestOrder({ data: { amountPaise: 100 } });
    expect(mocks.razorpay).toHaveBeenCalledWith(
      "orders",
      expect.objectContaining({
        body: expect.objectContaining({ amount: 100, currency: "INR" }),
      }),
    );
  });

  it("rejects any client attempt to change the ₹1 test amount", async () => {
    await expect(async () => createTestOrder({ data: { amountPaise: 100_000 } })).rejects.toThrow();
    expect(mocks.razorpay).not.toHaveBeenCalled();
  });

  it("does not allow non-admin accounts to create test orders", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(createTestOrder({ data: { amountPaise: 100 } })).rejects.toThrow("Forbidden");
    expect(mocks.razorpay).not.toHaveBeenCalled();
  });

  it("excludes retired plans from the privileged plan summary", async () => {
    const rows = [
      { code: "spark", active: true },
      { code: "retired", active: false },
    ];
    let filtered = rows;
    const query = {
      select: () => query,
      eq: (column: string, value: boolean) => {
        if (column === "active") filtered = rows.filter((row) => row.active === value);
        return query;
      },
      order: async () => ({ data: filtered, error: null }),
    };
    mocks.from.mockReturnValue(query);
    const result = await getPlanSummary();
    expect(result.plans.map((plan: { code: string }) => plan.code)).toEqual(["spark"]);
  });

  it("bounds teacher-written assignment email text and removes markup and links", async () => {
    const assignmentId = "00000000-0000-4000-8000-000000000002";
    mocks.from.mockImplementation((table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({
          data: {
            id: assignmentId,
            class_id: "class",
            published: true,
            title: `<b>https://example.invalid/unwanted</b> ${"x".repeat(200)}`,
            due_date: "2026-12-10T10:00:00Z",
            classes: { name: "<b>Class</b>" },
          },
          error: null,
        }),
        limit: async () => ({ data: [{ student_id: "student" }], error: null }),
        in: async () => ({
          data: [{ id: "student", email: "student@example.invalid", full_name: "Student" }],
          error: null,
        }),
      };
      if (!["assignments", "class_members", "profiles"].includes(table))
        throw new Error("Unexpected table");
      return query;
    });
    mocks.sendEmail.mockResolvedValue({ sent: true });
    await emailAssignmentPosted({ data: { id: assignmentId } });
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      "assignment-posted",
      "student@example.invalid",
      expect.objectContaining({
        templateData: expect.objectContaining({
          title: ` ${"x".repeat(119)}`,
          className: "Class",
          assignmentId,
          dueDate: "2026-12-10T10:00:00Z",
        }),
      }),
    );
  });
});
