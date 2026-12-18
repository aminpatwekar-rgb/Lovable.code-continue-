import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  razorpay: vi.fn(),
  razorpayEnv: vi.fn(() => ({ mode: "direct", keyId: "test-key", keySecret: "test-secret" }) as Record<string, unknown>),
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
      handler: (fn: (input: unknown) => unknown, serverFn?: (input: unknown) => unknown) =>
        (input?: { data?: unknown }) =>
          (serverFn ?? fn)({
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
  razorpayEnv: mocks.razorpayEnv,
}));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: mocks.sendEmail }));

import { createTestOrder, verifyTestPayment } from "./razorpay-test.functions";
import { getPlanSummary, importStudentsFromCsv } from "./onyx.features.functions";
import { importClassStudents } from "./class.functions";
import { assignInstitutionMembers } from "./admin.functions";
import { emailAssignmentPosted, emailGradesReleased } from "./notify-email.functions";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.razorpayEnv.mockReturnValue({
    mode: "direct",
    keyId: "test-key",
    keySecret: "test-secret",
  });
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

  it("blocks probing unrelated Razorpay payments in gateway mode", async () => {
    mocks.razorpayEnv.mockReturnValue({
      mode: "gateway",
      keyId: "rzp_test_gateway",
      connectionKey: "conn-secret",
      lovableKey: "lovable-secret",
    });
    mocks.razorpay.mockResolvedValueOnce({ id: "order_test123", amount: 100, currency: "INR" });
    const order = await createTestOrder({ data: { amountPaise: 100 } });

    await expect(
      verifyTestPayment({
        data: {
          razorpay_order_id: "order_unrelated",
          razorpay_payment_id: "pay_unrelated",
          razorpay_signature: "sig",
          testToken: order.testToken,
        },
      }),
    ).rejects.toThrow("Invalid test checkout token");
    expect(mocks.razorpay).toHaveBeenCalledTimes(1);

    mocks.razorpay.mockResolvedValueOnce({
      items: [{ id: "pay_ok123", order_id: "order_test123", status: "captured" }],
    });
    const verified = await verifyTestPayment({
      data: {
        razorpay_order_id: "order_test123",
        razorpay_payment_id: "pay_ok123",
        razorpay_signature: "sig",
        testToken: order.testToken,
      },
    });
    expect(verified).toEqual({ verified: true, method: "api" });
    expect(mocks.razorpay).toHaveBeenLastCalledWith("orders/order_test123/payments");
  });

  it("rejects adversarial email strings quickly in assignInstitutionMembers", async () => {
    const start = Date.now();
    const evilEmail = `${"@".repeat(5000)}.${".".repeat(5000)} `;
    await expect(async () =>
      assignInstitutionMembers({
        data: {
          institutionId: "00000000-0000-4000-8000-000000000010",
          emails: [evilEmail],
        },
      }),
    ).rejects.toThrow();
    expect(Date.now() - start).toBeLessThan(200);
  });

  it("blocks importClassStudents and importStudentsFromCsv without csv_import plan entitlement", async () => {
    const classId = "00000000-0000-4000-8000-000000000021";
    const instId = "00000000-0000-4000-8000-000000000031";
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: name === "is_class_teacher" ? true : false,
      error: null,
    }));
    const touchedTables: string[] = [];
    mocks.from.mockImplementation((table: string) => {
      touchedTables.push(table);
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () =>
          table === "classes"
            ? {
                data: {
                  id: classId,
                  teacher_id: "t1",
                  archived: false,
                  institution_id: instId,
                  department_id: null,
                },
                error: null,
              }
            : { data: { id: "t1", institution_id: instId, is_active: true }, error: null },
      };
      return q;
    });

    await expect(
      importClassStudents({
        data: {
          classId,
          students: [{ email: "student@example.com", full_name: "Student", roll_no: "1" }],
        },
      }),
    ).rejects.toThrow("CSV student import is not included in your current plan.");
    await expect(
      importStudentsFromCsv({
        data: { classId, csv: "email,full_name,roll_no\nstudent@example.com,Student,1" },
      }),
    ).rejects.toThrow("CSV student import is not included in your current plan.");
    expect(touchedTables).not.toContain("class_members");
  });

  it("prevents non-admin teachers from probing arbitrary accounts in CSV/class import", async () => {
    const classId = "00000000-0000-4000-8000-000000000020";
    const instId = "00000000-0000-4000-8000-000000000030";
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: name === "is_class_teacher" || name === "enforce_csv_import_feature" ? true : name === "has_role" || name === "is_institution_admin" ? false : 30,
      error: null,
    }));

    // Non-institution class: non-admin teacher cannot probe arbitrary emails at all.
    mocks.from.mockImplementation((table: string) => {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () =>
          table === "classes"
            ? { data: { id: classId, teacher_id: "t1", archived: false, institution_id: null, department_id: null }, error: null }
            : { data: { id: "t1", institution_id: null, is_active: true }, error: null },
      };
      return q;
    });
    await expect(
      importStudentsFromCsv({
        data: { classId, csv: "email,full_name,roll_no\nprobe@example.com,Probe,1" },
      }),
    ).rejects.toThrow("institution-managed classes");
    await expect(
      importClassStudents({
        data: { classId, students: [{ email: "probe@example.com", full_name: "Probe", roll_no: "1" }] },
      }),
    ).rejects.toThrow("institution-managed classes");

    // Institution class: scopes profile lookup to institution_id and gives a uniform skip reason.
    const eqCalls: Array<[string, unknown]> = [];
    mocks.from.mockImplementation((table: string) => {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (col: string, val: unknown) => {
          eqCalls.push([`${table}.${col}`, val]);
          return q;
        },
        in: async () => ({ data: [], error: null }),
        maybeSingle: async () =>
          table === "classes"
            ? { data: { id: classId, teacher_id: "t1", archived: false, institution_id: instId, department_id: null }, error: null }
            : { data: { id: "t1", institution_id: instId, is_active: true }, error: null },
      };
      if (table === "class_members") {
        q["eq"] = async () => ({ data: [], error: null });
      }
      return q;
    });
    const csvRes = await importStudentsFromCsv({
      data: { classId, csv: "email,full_name,roll_no\noutsider@example.com,Outsider,1" },
    });
    expect(eqCalls).toContainEqual(["profiles.institution_id", instId]);
    expect(csvRes.skippedRows).toEqual([
      { line: 2, reason: "Student is not eligible for import into this class." },
    ]);

    const classRes = await importClassStudents({
      data: { classId, students: [{ email: "outsider@example.com", full_name: "Outsider", roll_no: "1" }] },
    });
    expect(classRes.errors).toEqual([
      "Row 2: Student is not eligible for import into this class.",
    ]);
  });

  it("bounds teacher-written text in grade-released email notices", async () => {
    const assignmentId = "00000000-0000-4000-8000-000000000003";
    mocks.from.mockImplementation((table: string) => {
      const query: Record<string, unknown> = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({
          data: {
            id: assignmentId,
            class_id: "class",
            max_marks: 20,
            title: "<i>https://phish.example/login</i> Essay",
            classes: { name: "<b>History</b>" },
          },
          error: null,
        }),
        limit: async () => ({
          data: [{ id: "sub-1", student_id: "student", marks_awarded: 19 }],
          error: null,
        }),
        in: async () => ({
          data: [{ id: "student", email: "student@example.invalid", full_name: "Student", is_active: true }],
          error: null,
        }),
      };
      if (!["assignments", "submissions", "profiles"].includes(table))
        throw new Error("Unexpected table");
      return query;
    });
    mocks.sendEmail.mockResolvedValue({ sent: true });
    await emailGradesReleased({ data: { id: assignmentId } });
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      "grade-released",
      "student@example.invalid",
      expect.objectContaining({
        templateData: expect.objectContaining({
          title: " Essay",
          className: "History",
        }),
      }),
    );
  });
});
