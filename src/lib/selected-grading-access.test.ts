import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  caller: "caller",
  owner: "other",
  creator: "caller",
  member: false,
  admin: false,
  teacher: true,
  active: true,
  enrolled: true,
  rpcError: false,
  writes: [] as string[],
  filters: [] as string[],
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (input: unknown): unknown => input;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler: (fn: (input: unknown) => unknown) => (input: { data: unknown }) =>
        fn({
          data: validate(input.data),
          context: { userId: state.caller, supabase: db },
        }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));

const db = {
  rpc: async (name: string) => ({
    data: name === "has_role" ? state.admin : state.owner === state.caller || state.member,
    error: state.rpcError ? { message: "failed" } : null,
  }),
  from: (table: string) => {
    const q = {
      select: () => q,
      eq: (column: string, value: unknown) => {
        state.filters.push(`${table}.${column}=${value}`);
        return q;
      },
      is: () => q,
      not: () => q,
      in: () => q,
      order: () => q,
      range: () => q,
      insert: () => {
        state.writes.push(table);
        return q;
      },
      update: () => {
        state.writes.push(table);
        return q;
      },
      maybeSingle: async () => ({
        data:
          table === "profiles"
            ? { is_active: state.active, institution_id: null }
            : table === "classes"
              ? { id: "class", teacher_id: state.owner, institution_id: null }
              : table === "class_members"
                ? (
                    state.filters.includes("class_members.member_role=student")
                      ? state.enrolled
                      : state.member
                  )
                  ? { student_id: state.caller }
                  : null
                : table === "assignments"
                  ? { id: "assignment", teacher_id: state.creator, class_id: "class" }
                  : table === "quizzes"
                    ? { id: "quiz", teacher_id: state.creator, class_id: "class" }
                    : table === "quiz_attempts"
                      ? {
                          id: "attempt",
                          quiz_id: "quiz",
                          student_id: "student",
                          status: "submitted",
                        }
                      : null,
        error: null,
      }),
      then: (resolve: (value: unknown) => void) =>
        resolve({
          data:
            table === "user_roles"
              ? [{ role: state.admin ? "admin" : state.teacher ? "teacher" : "student" }]
              : [],
          error: null,
        }),
    };
    return q;
  },
};

import { assertCanGradeClassItem } from "./grading/class-access.server";
import { getAssignmentGradingQueue, getQuizGradingQueue } from "./grading/overview.functions";
import { getQuizAttemptForGrading, saveQuizAttemptGrade } from "./grading/quiz.functions";
import {
  getQuizReviewAttempt,
  getQuizReviewAttempts,
  grantQuizRetry,
} from "./quiz/review.functions";

beforeEach(() =>
  Object.assign(state, {
    owner: "other",
    creator: "caller",
    member: false,
    admin: false,
    teacher: true,
    active: true,
    enrolled: true,
    rpcError: false,
    writes: [],
    filters: [],
  }),
);

describe("selected former co-teacher permissions", () => {
  const actions = [
    [
      "assignment submissions",
      () => getAssignmentGradingQueue({ data: { assignmentId: "assignment" } }),
    ],
    ["quiz grading queue", () => getQuizGradingQueue({ data: { quizId: "quiz" } })],
    ["quiz grading details", () => getQuizAttemptForGrading({ data: { attemptId: "attempt" } })],
    [
      "quiz grade changes",
      () => saveQuizAttemptGrade({ data: { attemptId: "attempt", grades: [] } }),
    ],
    ["quiz review details", () => getQuizReviewAttempt({ data: { attemptId: "attempt" } })],
    ["quiz attempts", () => getQuizReviewAttempts({ data: { quizId: "quiz" } })],
    ["quiz retries", () => grantQuizRetry({ data: { quizId: "quiz", studentId: "student" } })],
  ] as const;
  for (const [name, action] of actions) {
    it(`rejects a removed creator from ${name}`, async () => {
      await expect(action()).rejects.toThrow("not allowed");
      expect(state.writes).toEqual([]);
    });
  }
  const check = () =>
    assertCanGradeClassItem({
      userId: state.caller,
      classId: "class",
      creatorId: state.creator,
      forbiddenMessage: "Forbidden",
    });
  it("retains class owner access regardless of item creator", async () => {
    state.owner = state.caller;
    state.creator = "other";
    await expect(check()).resolves.toMatchObject({ isTeacher: true });
  });
  it("retains current approved co-teacher access", async () => {
    state.member = true;
    await expect(check()).resolves.toMatchObject({ isTeacher: true });
    expect(state.filters).toContain("class_members.member_role=teacher");
  });
  it("retains platform administrator access", async () => {
    state.admin = true;
    await expect(check()).resolves.toMatchObject({ isAdmin: true });
  });
  it("rejects suspended creators and administrators", async () => {
    state.active = false;
    state.admin = true;
    await expect(check()).rejects.toThrow("Suspended");
  });
});
