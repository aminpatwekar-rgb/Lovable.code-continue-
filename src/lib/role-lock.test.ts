import { execFile, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";

// Explicit opt-in to a disposable localhost database; never uses Cloud PG variables.
const url = process.env["ONYX_SECURITY_TEST_DATABASE"];
const teacher = "00000000-0000-0000-0000-000000000001";
const student = "00000000-0000-0000-0000-000000000002";
const newTeacher = "00000000-0000-0000-0000-000000000003";
const newStudent = "00000000-0000-0000-0000-000000000004";
const admin = "00000000-0000-0000-0000-000000000005";

function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55432\/onyx_security_test$/.test(url)) {
    throw new Error("Security tests require the isolated localhost test database");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query,
    encoding: "utf8",
  }).trim();
}

function asUser(user: string, query: string) {
  return sql(
    `BEGIN; SET LOCAL test.uid='${user}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`,
  );
}

describe.skipIf(!url)("one-time onboarding role confirmation", () => {
  beforeAll(() => {
    sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE;");
    sql(readFileSync("src/lib/role-lock.fixture.sql", "utf8"));
    sql(readFileSync("drizzle/migrations/0028_lock_confirmed_account_roles.sql", "utf8"));
  });

  it("allows a new user to choose Teacher immediately", () => {
    expect(
      asUser(
        newTeacher,
        `SELECT public.confirm_account_role('teacher'); SELECT role FROM public.user_roles WHERE user_id='${newTeacher}';`,
      ),
    ).toContain("\nteacher\n");
  });

  it("allows a new user to choose Student", () => {
    expect(
      asUser(
        newStudent,
        `SELECT public.confirm_account_role('student'); SELECT role FROM public.user_roles WHERE user_id='${newStudent}';`,
      ),
    ).toContain("\nstudent\n");
  });

  it("blocks clearing a confirmed role", () => {
    expect(() =>
      asUser(teacher, `UPDATE public.profiles SET role_confirmed_at=NULL WHERE id='${teacher}'`),
    ).toThrow("Account roles must be managed through authorized procedures");
  });

  it("blocks rewriting a confirmed profile role", () => {
    expect(() =>
      asUser(teacher, `UPDATE public.profiles SET role='student' WHERE id='${teacher}'`),
    ).toThrow("Account roles must be managed through authorized procedures");
  });

  it("rejects a second onboarding role selection", () => {
    expect(() => asUser(teacher, "SELECT public.confirm_account_role('student')")).toThrow(
      "Role has already been confirmed",
    );
  });

  it("still allows ordinary profile edits", () => {
    expect(
      asUser(teacher, `UPDATE public.profiles SET full_name='Updated name' WHERE id='${teacher}'`),
    ).toContain("UPDATE 1");
  });

  it("still permits administrator-managed role changes", () => {
    expect(
      asUser(
        admin,
        `SELECT public.admin_set_user_role('${student}','teacher'); SELECT role FROM public.user_roles WHERE user_id='${student}'`,
      ),
    ).toContain("\nteacher\n");
  });

  it("never allows self-selection of administrator roles", () => {
    expect(() => asUser(newTeacher, "SELECT public.confirm_account_role('admin')")).toThrow(
      "This role cannot be self-selected",
    );
  });

  it("blocks direct role editing even before first-time confirmation", () => {
    expect(() =>
      asUser(
        newTeacher,
        `UPDATE public.profiles SET role='teacher', role_confirmed_at=now() WHERE id='${newTeacher}'`,
      ),
    ).toThrow("Account roles must be managed through authorized procedures");
  });

  it("keeps a Student choice locked too", () => {
    expect(() =>
      asUser(
        student,
        `UPDATE public.profiles SET role_confirmed_at=NULL WHERE id='${student}'; SELECT public.confirm_account_role('teacher')`,
      ),
    ).toThrow("Account roles must be managed through authorized procedures");
  });

  it("rejects suspended users during first-time role selection", () => {
    expect(() =>
      sql(
        `BEGIN; UPDATE public.profiles SET is_active=false WHERE id='${newTeacher}'; SET LOCAL test.uid='${newTeacher}'; SET LOCAL ROLE authenticated; SELECT public.confirm_account_role('teacher'); ROLLBACK;`,
      ),
    ).toThrow("This account is suspended");
  });

  it("allows only one of two simultaneous first-time choices", async () => {
    // The URL was validated by the fixture setup; both connections are local only.
    if (!url) throw new Error("Missing isolated test database");
    const execute = promisify(execFile);
    const results = await Promise.allSettled(
      ["teacher", "student"].map((selected) =>
        execute("psql", [
          url,
          "-X",
          "-v",
          "ON_ERROR_STOP=1",
          "-At",
          "-c",
          `BEGIN; SET LOCAL test.uid='${newTeacher}'; SET LOCAL ROLE authenticated; SELECT public.confirm_account_role('${selected}'); COMMIT;`,
        ]),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(sql(`SELECT count(*) FROM public.user_roles WHERE user_id='${newTeacher}'`)).toBe("1");
    expect(() => asUser(newTeacher, "SELECT public.confirm_account_role('student')")).toThrow(
      "Role has already been confirmed",
    );
  });
});
