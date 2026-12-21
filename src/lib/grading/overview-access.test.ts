import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  admin: false,
  current: false,
  institution: null as string | null,
  reads: [] as string[],
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: (arg: unknown) => unknown) => () => fn({ context: { userId: "teacher" } }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/grading/class-access.server", () => ({
  getActiveCallerScope: async () => ({
    userId: "teacher",
    isAdmin: state.admin,
    isTeacher: true,
    institutionId: null,
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const filters = new Map<string, unknown>();
      const q = {
        select: () => q,
        eq: (key: string, value: unknown) => {
          filters.set(key, value);
          return q;
        },
        in: (key: string, value: unknown) => {
          filters.set(key, value);
          return q;
        },
        not: () => q,
        range: () => q,
        then: (resolve: (v: unknown) => void) => {
          state.reads.push(table);
          let data: unknown[] = [];
          if (table === "class_members" && state.current) data = [{ class_id: "class" }];
          if (table === "classes" && filters.has("id"))
            data = [{ id: "class", institution_id: state.institution }];
          if (table === "assignments" || table === "quizzes") {
            if (
              state.admin ||
              (filters.get("class_id") as string[] | undefined)?.includes("class")
            ) {
              data = [{ id: "work", class_id: "class", title: "Work", classes: { name: "Class" } }];
            }
          }
          if (table === "submissions")
            data = [
              {
                id: "submission",
                assignment_id: "work",
                student_id: "student",
                status: "submitted",
              },
            ];
          resolve({ data, error: null });
        },
      };
      return q;
    },
  },
}));
import { getGradingOverview } from "./overview.functions";
beforeEach(() =>
  Object.assign(state, { admin: false, current: false, institution: null, reads: [] }),
);
describe("grading overview current class access", () => {
  it("does not read submissions or names for removed creators", async () => {
    const result = await getGradingOverview();
    expect(result.up_next).toEqual([]);
    expect(state.reads).not.toContain("submissions");
    expect(state.reads).not.toContain("quiz_attempts");
    expect(state.reads).not.toContain("profiles");
  });
  it("retains current co-teacher grading overview", async () => {
    state.current = true;
    expect((await getGradingOverview()).stats.waiting).toBe(1);
  });
  it("rejects stale institution membership", async () => {
    state.current = true;
    state.institution = "other-institution";
    expect((await getGradingOverview()).stats.waiting).toBe(0);
    expect(state.reads).not.toContain("submissions");
  });
  it("retains platform administrator overview", async () => {
    state.admin = true;
    expect((await getGradingOverview()).stats.waiting).toBe(1);
  });
});
