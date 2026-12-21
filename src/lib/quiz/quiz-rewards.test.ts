import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), writes: [] as string[] }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: (input: unknown) => unknown) => (input: { data: unknown }) =>
        fn({
          data: input.data,
          context: { userId: "student", supabase: mocks },
        }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
import { finalizeQuizAttempt } from "./grading.functions";

function setup(
  teacher: boolean,
  admin: boolean,
  enrolled = true,
  error = false,
  creator = "teacher",
) {
  mocks.rpc.mockImplementation(async (name: string) => ({
    data: name === "has_role" ? admin : teacher,
    error: error ? { message: "failed" } : null,
  }));
  mocks.from.mockImplementation((table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      is: () => q,
      update: () => {
        mocks.writes.push(table);
        return q;
      },
      insert: () => {
        mocks.writes.push(table);
        return q;
      },
      upsert: () => {
        mocks.writes.push(table);
        return q;
      },
      maybeSingle: async () => ({
        data:
          table === "quiz_attempts"
            ? {
                id: "attempt",
                quiz_id: "quiz",
                student_id: "student",
                status: "in_progress",
                max_score: null,
                quizzes: { class_id: "class", title: "Quiz", teacher_id: creator },
              }
            : table === "class_members"
              ? enrolled
                ? { student_id: "student" }
                : null
              : null,
        error: null,
      }),
      then: (resolve: (value: unknown) => void) =>
        resolve({
          data:
            table === "quiz_questions"
              ? [{ id: "question", type: "mcq", correct: ["a"], points: 10 }]
              : table === "quiz_answers"
                ? [{ id: "answer", question_id: "question", response: ["a"] }]
                : table === "quiz_attempts"
                  ? [{ id: "attempt" }]
                  : [],
          count: 0,
          error: null,
        }),
    };
    return q;
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.writes = [];
});
describe("quiz rewards exclude self-configured teacher scores", () => {
  for (const [name, teacher, admin] of [
    ["class owner", true, false],
    ["co-teacher", true, false],
    ["platform administrator", false, true],
  ] as const) {
    it(`${name} can finish a preview without earning rewards`, async () => {
      setup(teacher, admin);
      const result = await finalizeQuizAttempt({ data: { attemptId: "attempt" } });
      expect(result.score).toBe(10);
      expect(result.badges).toEqual([]);
      expect(mocks.writes).toContain("quiz_attempts");
      expect(mocks.writes).not.toContain("student_points");
      expect(mocks.writes).not.toContain("student_badges");
    });
  }
  it("enrolled students still earn automatically calculated points", async () => {
    setup(false, false);
    const result = await finalizeQuizAttempt({ data: { attemptId: "attempt" } });
    expect(result.score).toBe(10);
    expect(mocks.writes).toContain("student_points");
    expect(result.badges).toEqual(["perfect_quiz"]);
  });
  it("unenrolled accounts cannot receive quiz rewards", async () => {
    setup(false, false, false);
    await finalizeQuizAttempt({ data: { attemptId: "attempt" } });
    expect(mocks.writes).not.toContain("student_points");
  });
  it("a removed quiz creator cannot earn points from their own quiz", async () => {
    setup(false, false, true, false, "student");
    await finalizeQuizAttempt({ data: { attemptId: "attempt" } });
    expect(mocks.writes).not.toContain("student_points");
  });
  it("failed authorization checks stop grading and reward writes", async () => {
    setup(false, false, true, true);
    await expect(finalizeQuizAttempt({ data: { attemptId: "attempt" } })).rejects.toThrow(
      "Unable to verify",
    );
    expect(mocks.writes).toEqual([]);
  });
});
