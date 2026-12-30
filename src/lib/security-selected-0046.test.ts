import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_SELECTED_0046_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55434\/onyx_security_0046$/.test(url)) {
    throw new Error("Selected 0046 tests require an isolated localhost database");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query,
    encoding: "utf8",
    env: { ...process.env, PGSSLMODE: "disable" },
  }).trim();
}
function asUser(n: number, query: string) {
  return sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`);
}
function asUserCommit(n: number, query: string) {
  return sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; COMMIT;`);
}

describe.skipIf(!url)("selected 0046 classroom integrity and private reads", () => {
  beforeAll(() => {
    sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE;");
    sql(readFileSync("src/lib/security-dec29-selected.fixture.sql", "utf8"));
    sql(readFileSync("src/lib/security-selected-0046.fixture.sql", "utf8"));
    // The older fixture names these parameters first_id/second_id; the live helper uses _a/_b.
    sql(`DROP POLICY IF EXISTS profiles_read ON public.profiles;
      DROP POLICY IF EXISTS "student badges select" ON public.student_badges;
      DROP FUNCTION public.shares_class_with(uuid,uuid);`);
    sql(readFileSync("drizzle/migrations/0046_selected_classroom_integrity_and_private_reads.sql", "utf8"));
    sql(`CREATE POLICY "student badges select" ON public.student_badges
      FOR SELECT TO authenticated
      USING (student_id = auth.uid() OR public._is_active_admin() OR public.shares_class_with(auth.uid(), student_id));`);
    sql(`
      INSERT INTO profiles(id, full_name, is_active, institution_id) VALUES
        ('${uid(1)}','Teacher',true,'${uid(100)}'),
        ('${uid(2)}','Student',true,'${uid(100)}'),
        ('${uid(3)}','Suspended',false,'${uid(100)}'),
        ('${uid(5)}','Admin',true,NULL),
        ('${uid(6)}','Classmate',true,'${uid(100)}'),
        ('${uid(7)}','Other teacher',true,'${uid(100)}');
      INSERT INTO user_roles VALUES
        ('${uid(1)}','teacher'),('${uid(2)}','student'),('${uid(3)}','student'),
        ('${uid(5)}','admin'),('${uid(6)}','student'),('${uid(7)}','teacher');
      INSERT INTO classes(id,teacher_id,name,institution_id,join_code) VALUES
        ('${uid(10)}','${uid(1)}','Physics','${uid(100)}','CLASSCODE12');
      INSERT INTO class_members(class_id,student_id,member_role,full_name) VALUES
        ('${uid(10)}','${uid(2)}','student','Student'),
        ('${uid(10)}','${uid(3)}','student','Suspended'),
        ('${uid(10)}','${uid(6)}','student','Classmate');
      INSERT INTO rubrics(id,owner_id,title) VALUES
        ('${uid(20)}','${uid(7)}','Other teacher rubric'),
        ('${uid(21)}','${uid(1)}','Own rubric');
      INSERT INTO assignments(id,class_id,teacher_id,title) VALUES
        ('${uid(30)}','${uid(10)}','${uid(1)}','Assignment');
      INSERT INTO submissions(id,assignment_id,student_id,status,typed_content,marks_awarded,teacher_feedback,improvement_notes,grade_released) VALUES
        ('${uid(50)}','${uid(30)}','${uid(2)}','submitted','original',90,'Not yet','Improve',false);
      INSERT INTO student_badges(student_id,badge_id,class_id,awarded_by) VALUES
        ('${uid(2)}','${uid(70)}','${uid(10)}','${uid(1)}');
      INSERT INTO class_co_teacher_requests(id,class_id,user_id,full_name) VALUES
        ('${uid(60)}','${uid(10)}','${uid(7)}','Other teacher');
    `);
  });

  it("blocks self-awarded badges for teachers and platform administrators", () => {
    expect(() => asUser(5, `INSERT INTO student_badges(student_id,badge_id,class_id,awarded_by) VALUES ('${uid(5)}','${uid(71)}','${uid(10)}','${uid(5)}')`)).toThrow("row-level security");
    expect(() => asUser(1, `INSERT INTO student_badges(student_id,badge_id,class_id,awarded_by) VALUES ('${uid(1)}','${uid(72)}','${uid(10)}','${uid(1)}')`)).toThrow("row-level security");
    expect(asUser(1, `INSERT INTO student_badges(student_id,badge_id,class_id,awarded_by) VALUES ('${uid(2)}','${uid(73)}','${uid(10)}','${uid(1)}')`)).toContain("INSERT 0 1");
  });

  it("uses the server clock for badge awards", () => {
    expect(asUser(1, `INSERT INTO student_badges(student_id,badge_id,class_id,awarded_by,awarded_at) VALUES ('${uid(2)}','${uid(74)}','${uid(10)}','${uid(1)}','2000-01-01') RETURNING awarded_at > '2020-01-01'`)).toContain("\nt\n");
  });

  it("blocks suspended classmates from reading badges", () => {
    expect(asUser(3, `SELECT count(*) FROM student_badges WHERE student_id='${uid(2)}'`)).toContain("\n0\n");
    expect(asUser(6, `SELECT count(*) FROM student_badges WHERE student_id='${uid(2)}'`)).toContain("\n1\n");
  });

  it("rejects future attendance but allows past attendance", () => {
    expect(() => asUser(1, `INSERT INTO attendance_records(class_id,student_id,attendance_date,marked_by) VALUES ('${uid(10)}','${uid(2)}',CURRENT_DATE + 1,'${uid(1)}')`)).toThrow("future");
    expect(asUser(1, `INSERT INTO attendance_records(class_id,student_id,attendance_date,marked_by) VALUES ('${uid(10)}','${uid(2)}',CURRENT_DATE - 1,'${uid(1)}')`)).toContain("INSERT 0 1");
  });

  it("prevents attaching another teacher's rubric", () => {
    expect(() => asUser(1, `INSERT INTO assignments(id,class_id,teacher_id,title,rubric_id) VALUES ('${uid(31)}','${uid(10)}','${uid(1)}','Bad','${uid(20)}')`)).toThrow("rubric");
    expect(asUser(1, `INSERT INTO assignments(id,class_id,teacher_id,title,rubric_id) VALUES ('${uid(32)}','${uid(10)}','${uid(1)}','Good','${uid(21)}')`)).toContain("INSERT 0 1");
  });

  it("pins discussion creation time to the database clock", () => {
    expect(asUser(1, `INSERT INTO class_discussions(class_id,author_id,created_at) VALUES ('${uid(10)}','${uid(1)}','2000-01-01') RETURNING created_at > '2020-01-01'`)).toContain("\nt\n");
  });

  it("locks co-teacher decisions and prevents duplicate alerts", () => {
    asUserCommit(1, `SELECT respond_co_teacher_request('${uid(60)}',true)`);
    expect(() => asUser(1, `SELECT respond_co_teacher_request('${uid(60)}',true)`)).toThrow("already been handled");
    expect(sql(`SELECT count(*) FROM notifications WHERE user_id='${uid(7)}'`)).toBe("1");
    expect(sql(`SELECT pg_get_functiondef('public.respond_co_teacher_request(uuid,boolean)'::regprocedure) LIKE '%FOR UPDATE%'`)).toBe("t");
  });

  it("hides unreleased grade fields while preserving the student's own work", () => {
    expect(asUser(2, `SELECT count(*) FROM submissions WHERE id='${uid(50)}'`)).toContain("\n0\n");
    expect(asUser(2, `SELECT coalesce(get_my_submission('${uid(50)}',NULL)->>'marks_awarded','hidden')`)).toContain("\nhidden\n");
    expect(asUser(2, `SELECT get_my_submission('${uid(50)}',NULL)->>'typed_content'`)).toContain("\noriginal\n");
    sql(`UPDATE submissions SET grade_released=true WHERE id='${uid(50)}'`);
    expect(asUser(2, `SELECT marks_awarded FROM submissions WHERE id='${uid(50)}'`)).toContain("\n90\n");
    expect(asUser(2, `SELECT get_my_submission('${uid(50)}',NULL)->>'marks_awarded'`)).toContain("\n90\n");
  });

  it("keeps class join codes out of student reads and allows the owner", () => {
    expect(() => asUser(2, `SELECT join_code FROM classes WHERE id='${uid(10)}'`)).toThrow("permission denied");
    expect(() => asUser(2, `SELECT get_class_join_code('${uid(10)}')`)).toThrow("Not authorized");
    expect(asUser(2, `SELECT name FROM classes WHERE id='${uid(10)}'`)).toContain("\nPhysics\n");
    expect(asUser(1, `SELECT get_class_join_code('${uid(10)}')`)).toContain("\nCLASSCODE12\n");
  });
});
