import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_SELECTED_TEST_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55433\/onyx_security_selected_test$/.test(url)) {
    throw new Error("Disposable localhost database required");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query,
    encoding: "utf8",
    env: { ...process.env, PGSSLMODE: "disable" },
  }).trim();
}
const asUser = (n: number, query: string) =>
  sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`);

describe.skipIf(!url)("selected December 29 integrity and visibility rules", () => {
  beforeAll(() => {
    sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE;");
    sql(readFileSync("src/lib/security-dec29-selected.fixture.sql", "utf8"));
    sql(
      readFileSync("drizzle/migrations/0044_selected_integrity_and_visibility_guards.sql", "utf8"),
    );
    sql(readFileSync("drizzle/migrations/0045_selected_submission_first_submit_guard.sql", "utf8"));
    sql(`
      INSERT INTO profiles(id, full_name, email, is_active, institution_id) VALUES
        ('${uid(1)}','Teacher','teacher@example.test',true,'${uid(100)}'),
        ('${uid(2)}','Student','student@example.test',true,'${uid(100)}'),
        ('${uid(3)}','Suspended','suspended@example.test',false,'${uid(100)}'),
        ('${uid(4)}','Institution admin','inst@example.test',true,'${uid(100)}'),
        ('${uid(5)}','Platform admin','admin@example.test',true,NULL),
        ('${uid(6)}','Paid student','paid@example.test',true,NULL),
        ('${uid(7)}','Other teacher','other@example.test',true,'${uid(100)}');
      INSERT INTO user_roles VALUES
        ('${uid(1)}','teacher'),('${uid(2)}','student'),('${uid(3)}','student'),
        ('${uid(4)}','institution_admin'),('${uid(5)}','admin'),('${uid(6)}','student'),('${uid(7)}','teacher');
      INSERT INTO classes(id,teacher_id,name,institution_id) VALUES
        ('${uid(10)}','${uid(1)}','Class','${uid(100)}'),
        ('${uid(11)}','${uid(7)}','Other','${uid(100)}');
      INSERT INTO class_members VALUES
        ('${uid(10)}','${uid(2)}','student'),('${uid(10)}','${uid(3)}','student');
      INSERT INTO department_members VALUES
        ('${uid(200)}','${uid(2)}','student'),('${uid(200)}','${uid(3)}','student'),('${uid(200)}','${uid(4)}','teacher');
      INSERT INTO assignments(id,class_id,teacher_id,title) VALUES ('${uid(30)}','${uid(10)}','${uid(1)}','Assignment');
      INSERT INTO submissions(id,assignment_id,student_id,status,typed_content) VALUES
        ('${uid(50)}','${uid(30)}','${uid(2)}','in_progress','draft'),
        ('${uid(51)}','${uid(30)}','${uid(3)}','submitted','original');
      INSERT INTO quizzes(id,class_id,teacher_id,published,max_attempts) VALUES
        ('${uid(40)}','${uid(10)}','${uid(1)}',true,2),('${uid(41)}','${uid(10)}','${uid(1)}',true,1);
      INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no) VALUES
        ('${uid(60)}','${uid(40)}','${uid(2)}',1),('${uid(61)}','${uid(41)}','${uid(2)}',1);
      INSERT INTO ai_detection_scans(submission_id,scanned_by) VALUES ('${uid(50)}','${uid(1)}');
    `);
  });

  it("blocks suspended members from class reads while preserving active membership", () => {
    expect(asUser(3, `SELECT count(*) FROM classes WHERE id='${uid(10)}'`)).toContain("\n0\n");
    expect(asUser(2, `SELECT count(*) FROM classes WHERE id='${uid(10)}'`)).toContain("\n1\n");
  });

  it("hides suspended department affiliations from institution admins only", () => {
    expect(asUser(4, `SELECT string_agg(user_id::text,',') FROM department_members`)).toContain(
      uid(2),
    );
    expect(
      asUser(4, `SELECT count(*) FROM department_members WHERE user_id='${uid(3)}'`),
    ).toContain("\n0\n");
    expect(
      asUser(2, `SELECT count(*) FROM department_members WHERE user_id='${uid(2)}'`),
    ).toContain("\n1\n");
  });

  it("keeps teacher access to names but not private student account status", () => {
    expect(asUser(1, `SELECT count(*) FROM profiles WHERE id='${uid(2)}'`)).toContain("\n0\n");
    expect(
      asUser(1, `SELECT full_name FROM get_profile_summaries(ARRAY['${uid(2)}'::uuid])`),
    ).toContain("Student");
    expect(asUser(5, `SELECT is_active FROM profiles WHERE id='${uid(3)}'`)).toContain("\nf\n");
  });

  it("rejects paid students creating rubrics but allows teachers", () => {
    expect(() =>
      asUser(6, `INSERT INTO rubrics(id,owner_id,title) VALUES ('${uid(70)}','${uid(6)}','No')`),
    ).toThrow("row-level security");
    expect(
      asUser(1, `INSERT INTO rubrics(id,owner_id,title) VALUES ('${uid(70)}','${uid(1)}','Yes')`),
    ).toContain("INSERT 0 1");
  });

  it("locks submitted student work without blocking the first submission", () => {
    const result = asUser(
      2,
      `
      UPDATE submissions SET typed_content='final',status='submitted' WHERE id='${uid(50)}';
      UPDATE submissions SET typed_content='changed' WHERE id='${uid(50)}';
      SELECT status||':'||typed_content FROM submissions WHERE id='${uid(50)}';
    `,
    );
    expect(result).toContain("UPDATE 0");
    expect(result).toContain("submitted:final");
  });

  it("does not expose AI scan operators to class teachers", () => {
    expect(
      asUser(1, `SELECT status FROM ai_detection_scans WHERE submission_id='${uid(50)}'`),
    ).toContain("done");
    expect(() =>
      asUser(1, `SELECT scanned_by FROM ai_detection_scans WHERE submission_id='${uid(50)}'`),
    ).toThrow("permission denied");
  });

  it("numbers student attempts on the server and enforces the quiz limit", () => {
    expect(
      asUser(
        2,
        `INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no) VALUES ('${uid(71)}','${uid(40)}','${uid(2)}',99) RETURNING attempt_no`,
      ),
    ).toContain("\n2\n");
    expect(() =>
      asUser(
        2,
        `INSERT INTO quiz_attempts(id,quiz_id,student_id,attempt_no) VALUES ('${uid(72)}','${uid(41)}','${uid(2)}',2)`,
      ),
    ).toThrow("used all your attempts");
  });

  it("pins assignment and announcement creation dates to the database clock", () => {
    for (const table of ["assignments", "announcements"] as const) {
      const id = table === "assignments" ? uid(80) : uid(81);
      const insert =
        table === "assignments"
          ? `INSERT INTO assignments(id,class_id,teacher_id,title,created_at) VALUES ('${id}','${uid(10)}','${uid(1)}','New','2000-01-01')`
          : `INSERT INTO announcements(id,author_id,class_id,title,created_at) VALUES ('${id}','${uid(1)}','${uid(10)}','New','2000-01-01')`;
      const check = `${insert}; UPDATE ${table} SET created_at='2000-01-01' WHERE id='${id}'; SELECT created_at>'2020-01-01' FROM ${table} WHERE id='${id}'`;
      expect(asUser(1, check)).toContain("\nt\n");
    }
  });
});
