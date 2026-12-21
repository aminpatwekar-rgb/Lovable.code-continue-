import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_TEST_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55432\/onyx_security_test$/.test(url)) {
    throw new Error("Security tests require the isolated localhost database");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query,
    encoding: "utf8",
    env: { ...process.env, PGSSLMODE: "disable" },
  }).trim();
}
function asUser(n: number, query: string) {
  return sql(
    `BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`,
  );
}
describe.skipIf(!url)("eight selected suspension and grading findings", () => {
  beforeAll(() => {
    sql(
      "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS storage CASCADE;",
    );
    sql(readFileSync("src/lib/selected-suspension.fixture.sql", "utf8"));
    sql(
      readFileSync("drizzle/migrations/0040_selected_suspension_and_submission_status.sql", "utf8"),
    );
    sql(`CREATE POLICY quiz_read ON quizzes FOR SELECT TO authenticated USING(can_view_quiz(id,auth.uid()));
      CREATE POLICY quiz_owner_read ON quizzes FOR SELECT TO authenticated USING(teacher_id=auth.uid());
      CREATE POLICY storage_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id<>'announcement-attachments' OR can_view_announcement(split_part(name,'/',1)::uuid,auth.uid()));
      CREATE POLICY submission_all ON submissions FOR ALL TO authenticated USING(student_id=auth.uid() OR is_assignment_owner(assignment_id,auth.uid()) OR _is_active_admin());
      INSERT INTO profiles VALUES ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${uid(n)}',${![3, 4, 6].includes(n)},'Name','name@example.test')`).join(",")};
      INSERT INTO user_roles VALUES ('${uid(1)}','teacher'),('${uid(4)}','admin'),('${uid(5)}','admin'),('${uid(6)}','teacher'),('${uid(7)}','teacher');
      INSERT INTO classes VALUES ('${uid(10)}','${uid(1)}','Class','${uid(20)}',NULL),('${uid(11)}','${uid(6)}','Suspended','${uid(20)}',NULL);
      INSERT INTO class_members VALUES ('${uid(10)}','${uid(2)}','Student','student'),('${uid(10)}','${uid(3)}','Suspended','student'),('${uid(10)}','${uid(7)}','Teacher','teacher');
      INSERT INTO department_members VALUES ('${uid(20)}','${uid(2)}','student');
      INSERT INTO assignments VALUES ('${uid(30)}','${uid(10)}','${uid(1)}');
      INSERT INTO submissions VALUES ('${uid(31)}','${uid(30)}','${uid(2)}','submitted'),('${uid(32)}','${uid(30)}','${uid(1)}','submitted');
      INSERT INTO announcements VALUES ('${uid(40)}','${uid(10)}','class');
      INSERT INTO quizzes VALUES ('${uid(41)}','${uid(10)}','${uid(1)}',true),('${uid(42)}','${uid(11)}','${uid(6)}',true);
      INSERT INTO storage.objects VALUES ('announcement-attachments','${uid(40)}/file'),('unrelated-bucket','file');
      INSERT INTO class_co_teacher_requests VALUES ('${uid(50)}','${uid(10)}','${uid(7)}','Teacher','pending',NULL),('${uid(51)}','${uid(11)}','${uid(7)}','Teacher','pending',NULL);`);
  });
  for (const n of [3, 4, 6]) {
    for (const table of ["announcements", "quizzes"]) {
      it(`blocks suspended account ${n} reading ${table}`, () => {
        expect(asUser(n, `SELECT count(*) FROM ${table}`)).toContain("\n0\n");
      });
    }
    it(`blocks suspended account ${n} downloading announcement files`, () => {
      expect(
        asUser(
          n,
          "SELECT count(*) FROM storage.objects WHERE bucket_id='announcement-attachments'",
        ),
      ).toContain("\n0\n");
    });
  }
  it("keeps active member announcement and quiz access", () => {
    for (const table of ["announcements", "quizzes"])
      expect(asUser(2, `SELECT count(*) FROM ${table}`)).toContain("\n1\n");
    expect(
      asUser(2, "SELECT count(*) FROM storage.objects WHERE bucket_id='announcement-attachments'"),
    ).toContain("\n1\n");
  });
  it("does not change unrelated bucket reads", () =>
    expect(
      asUser(3, "SELECT count(*) FROM storage.objects WHERE bucket_id='unrelated-bucket'"),
    ).toContain("\n1\n"));
  it("blocks suspended owners approving co-teachers", () =>
    expect(() => asUser(6, `SELECT respond_co_teacher_request('${uid(51)}',true)`)).toThrow(
      "Active account required",
    ));
  it("keeps active owner co-teacher approval", () =>
    expect(
      asUser(
        1,
        `SELECT respond_co_teacher_request('${uid(50)}',true); SELECT status FROM class_co_teacher_requests WHERE id='${uid(50)}'`,
      ),
    ).toContain("approved"));
  it("blocks suspended administrators transferring ownership", () =>
    expect(() => asUser(4, `SELECT admin_transfer_class('${uid(10)}','${uid(7)}')`)).toThrow(
      "Active account required",
    ));
  it("keeps active administrator class transfer", () =>
    expect(
      asUser(
        5,
        `SELECT admin_transfer_class('${uid(10)}','${uid(7)}'); SELECT teacher_id FROM classes WHERE id='${uid(10)}'`,
      ),
    ).toContain(uid(7)));
  it("blocks suspended teachers enrolling students", () =>
    expect(() =>
      asUser(6, `SELECT enroll_students_in_class('${uid(11)}',ARRAY['${uid(2)}'::uuid])`),
    ).toThrow("Active account required"));
  it("keeps active teacher enrollment", () =>
    expect(
      asUser(1, `SELECT enroll_students_in_class('${uid(10)}',ARRAY['${uid(2)}'::uuid])`),
    ).toContain('"enrolled": 0'));
  for (const status of ["reviewed", "completed", "returned"]) {
    it(`blocks student setting ${status}`, () =>
      expect(() =>
        asUser(2, `UPDATE submissions SET status='${status}' WHERE id='${uid(31)}'`),
      ).toThrow("Only graders"));
    it(`allows authorized teacher setting ${status}`, () =>
      expect(
        asUser(
          1,
          `UPDATE submissions SET status='${status}' WHERE id='${uid(31)}' RETURNING status`,
        ),
      ).toContain(status));
  }
  it("blocks teacher self-review status", () =>
    expect(() =>
      asUser(1, `UPDATE submissions SET status='reviewed' WHERE id='${uid(32)}'`),
    ).toThrow("Only graders"));
  it("keeps student submission and revision states", () => {
    for (const status of ["in_progress", "submitted", "late"])
      expect(
        asUser(
          2,
          `UPDATE submissions SET status='${status}' WHERE id='${uid(31)}' RETURNING status`,
        ),
      ).toContain(status);
  });
  it("keeps authoritative server grading", () =>
    expect(
      sql(
        `BEGIN; UPDATE submissions SET status='reviewed' WHERE id='${uid(31)}' RETURNING status; ROLLBACK;`,
      ),
    ).toContain("reviewed"));
});
