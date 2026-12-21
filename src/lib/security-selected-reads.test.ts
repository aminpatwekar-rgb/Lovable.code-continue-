import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_TEST_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const klass = uid(10), paidClass = uid(11), rubric = uid(20), attempt = uid(30);
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55432\/onyx_security_test$/.test(url)) {
    throw new Error("Security tests require the isolated localhost database");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], { input: query, encoding: "utf8" }).trim();
}
function asUser(n: number, query: string) {
  return sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`);
}
function count(n: number, table: string) {
  return asUser(n, `SELECT count(*) FROM ${table}`).split("\n").at(-2);
}
describe.skipIf(!url)("selected security read and grading safeguards", () => {
  beforeAll(() => {
    sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS storage CASCADE; DROP SCHEMA IF EXISTS extensions CASCADE;");
    sql(readFileSync("src/lib/security-selected-reads.fixture.sql", "utf8"));
    sql(readFileSync("drizzle/migrations/0035_selected_assignment_visibility_entitlement_and_self_grading_guards.sql", "utf8"));
    sql(readFileSync("drizzle/migrations/0036_preserve_paid_class_collaborator_read_access.sql", "utf8"));
    sql("CREATE TABLE quizzes(id uuid PRIMARY KEY,class_id uuid); GRANT SELECT ON quizzes TO authenticated;");
    sql(readFileSync("drizzle/migrations/0037_exclude_self_review_of_quiz_answers.sql", "utf8"));
    sql("CREATE TRIGGER quiz_answers_protect_grading BEFORE INSERT OR UPDATE ON quiz_answers FOR EACH ROW EXECUTE FUNCTION protect_quiz_answer_grading();");
    const usage = readFileSync("drizzle/migrations/0027_selected_points_suspension_class_limits_resource_sizes.sql", "utf8");
    sql(usage.slice(usage.indexOf("CREATE OR REPLACE FUNCTION public.get_storage_usage"), usage.indexOf("CREATE OR REPLACE FUNCTION public.enforce_class_resource_size")));
    const storage = readFileSync("drizzle/migrations/0033_close_remaining_security_findings.sql", "utf8");
    const uploadStart = storage.indexOf("CREATE OR REPLACE FUNCTION public.assert_assignment_upload_quota");
    sql(storage.slice(uploadStart, storage.indexOf("-- 4. Removed co-teachers", uploadStart)));
    sql("CREATE TABLE rubric_grades(submission_id uuid,awarded_points numeric,graded_by uuid); GRANT ALL ON rubric_grades TO authenticated;");
    sql(readFileSync("drizzle/migrations/0038_selected_rubric_self_review_and_upload_quota_authorization.sql", "utf8"));
    sql(readFileSync("drizzle/migrations/0039_block_selected_rubric_self_awards.sql", "utf8"));
    sql("ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; CREATE POLICY object_read ON storage.objects FOR SELECT TO authenticated USING(true);");
    sql(`INSERT INTO profiles VALUES ${[1,2,3,4,5,6,7].map((n) => `('${uid(n)}',${n !== 3 && n !== 4},NULL)`).join(",")};
      INSERT INTO user_roles VALUES ('${uid(1)}','teacher'),('${uid(4)}','admin'),('${uid(5)}','admin'),('${uid(6)}','teacher'),('${uid(7)}','teacher');
      INSERT INTO test_paid_users VALUES ('${uid(6)}');
      INSERT INTO classes VALUES ('${klass}','${uid(1)}',NULL),('${paidClass}','${uid(6)}',NULL);
      INSERT INTO class_members VALUES ('${klass}','${uid(2)}','student'),('${klass}','${uid(3)}','student'),('${paidClass}','${uid(2)}','student'),('${paidClass}','${uid(7)}','co_teacher');
      INSERT INTO quizzes VALUES ('${uid(50)}','${klass}'),('${uid(51)}','${paidClass}');
      INSERT INTO rubrics VALUES ('${rubric}','${uid(6)}'),('${uid(21)}','${uid(1)}');
      INSERT INTO rubric_criteria VALUES ('${uid(22)}','${rubric}'),('${uid(23)}','${uid(21)}');
      INSERT INTO rubric_levels VALUES ('${uid(24)}','${uid(22)}'),('${uid(25)}','${uid(23)}');
      INSERT INTO assignments VALUES ('${uid(40)}','${klass}','${uid(1)}',true,false,NULL),('${uid(41)}','${klass}','${uid(1)}',false,false,NULL),('${uid(42)}','${klass}','${uid(1)}',true,true,NULL),('${uid(43)}','${paidClass}','${uid(6)}',true,false,'${rubric}');
      INSERT INTO calendar_events VALUES (1,'${uid(1)}',NULL),(2,'${uid(6)}',NULL),(3,'${uid(6)}','${paidClass}');
      INSERT INTO attendance_records VALUES ('${klass}','${uid(2)}'),('${paidClass}','${uid(2)}');
      INSERT INTO class_discussions VALUES ('${klass}','${uid(1)}');
      INSERT INTO quiz_attempts(id,quiz_id,student_id) VALUES ('${attempt}','${uid(50)}','${uid(1)}'),('${uid(31)}','${uid(50)}','${uid(2)}');
      INSERT INTO submissions(id,assignment_id,student_id) VALUES ('${uid(60)}','${uid(40)}','${uid(1)}'),('${uid(61)}','${uid(40)}','${uid(2)}');
      INSERT INTO assignment_attachments VALUES ('${uid(40)}','${uid(40)}/file',1);`);
  });
  it("students see published active assignments only", () => expect(count(2, "assignments")).toBe("2"));
  it("teachers retain their drafts and archives", () => expect(count(1, "assignments")).toBe("3"));
  it("suspended students cannot read assignments", () => expect(count(3, "assignments")).toBe("0"));
  it("suspended administrators cannot read assignments", () => expect(count(4, "assignments")).toBe("0"));
  it("active administrators retain assignment visibility", () => expect(count(5, "assignments")).toBe("4"));
  it("suspended members cannot read discussions", () => expect(count(3, "class_discussions")).toBe("0"));
  it("active members can read discussions", () => expect(count(2, "class_discussions")).toBe("1"));
  it("unpaid personal calendars stay hidden despite ALL policies", () => expect(count(1, "calendar_events")).toBe("0"));
  it("paid personal and class calendars remain available", () => expect(count(6, "calendar_events")).toBe("2"));
  it("students can read only attendance in paid classes", () => expect(count(2, "attendance_records")).toBe("1"));
  it("unpaid teachers cannot bypass attendance with ALL policies", () => expect(count(1, "attendance_records")).toBe("0"));
  it("unpaid rubric titles criteria and levels stay hidden", () => {
    for (const table of ["rubrics", "rubric_criteria", "rubric_levels"]) expect(count(1, table)).toBe("0");
  });
  it("paid rubric guides remain readable", () => {
    for (const table of ["rubrics", "rubric_criteria", "rubric_levels"]) expect(count(6, table)).toBe("1");
  });
  it("co-teachers use the paid class owner's rubric benefit", () => {
    for (const table of ["rubrics", "rubric_criteria", "rubric_levels"]) expect(count(7, table)).toBe("1");
  });
  it("platform administrator bypass is retained", () => {
    expect(count(5, "calendar_events")).toBe("3");
    expect(count(5, "attendance_records")).toBe("2");
    expect(count(5, "rubrics")).toBe("2");
  });
  it("teachers cannot update their own quiz scores", () => {
    expect(() => asUser(1, `UPDATE quiz_attempts SET score=100,max_score=100,status='graded' WHERE id='${attempt}'`)).toThrow("You cannot grade your own work");
  });
  it("teachers cannot insert pre-graded own attempts", () => {
    expect(asUser(1, `INSERT INTO quiz_attempts(id,quiz_id,student_id,score,max_score,status) VALUES ('${uid(32)}','${uid(50)}','${uid(1)}',100,100,'graded') RETURNING coalesce(score::text,'none')||':'||status`)).toContain("none:in_progress");
  });
  it("teachers cannot update their own submission grades", () => {
    expect(() => asUser(1, `UPDATE submissions SET marks_awarded=100,grade_released=true WHERE id='${uid(60)}'`)).toThrow("You cannot grade your own work");
  });
  it("teacher grading of another student remains supported", () => {
    expect(asUser(1, `UPDATE submissions SET marks_awarded=90,grade_released=true WHERE id='${uid(61)}' RETURNING marks_awarded`)).toContain("90");
  });
  it("record ownership cannot be moved around grading guards", () => {
    expect(() => asUser(1, `UPDATE submissions SET student_id='${uid(2)}',marks_awarded=90 WHERE id='${uid(60)}'`)).toThrow("You cannot grade your own work");
  });
  it("own quiz answer grading values are ignored", () => {
    expect(asUser(1, `INSERT INTO quiz_answers VALUES ('${attempt}','${uid(70)}',true,100,'perfect') RETURNING coalesce(awarded_points::text,'none')`)).toContain("none");
  });
  it("teachers cannot review their own quiz attempts", () => {
    expect(asUser(1, `SELECT reviews_attempt('${attempt}',auth.uid())`)).toContain("\nf\n");
  });
  it("platform administrators cannot review their own quiz attempts", () => {
    expect(asUser(5, `INSERT INTO quiz_attempts(id,quiz_id,student_id) VALUES ('${uid(32)}','${uid(50)}',auth.uid()); SELECT reviews_attempt('${uid(32)}',auth.uid())`)).toContain("\nf\n");
  });
  it("self-owned quiz answer updates preserve server-awarded grades", () => {
    sql(`INSERT INTO quiz_answers VALUES ('${attempt}','${uid(71)}',false,3,'original')`);
    expect(asUser(1, `UPDATE quiz_answers SET is_correct=true,awarded_points=100,feedback='perfect' WHERE question_id='${uid(71)}' RETURNING is_correct::text||':'||awarded_points||':'||feedback`)).toContain("false:3:original");
  });
  it("administrators cannot insert self-awarded answer points", () => {
    expect(asUser(5, `INSERT INTO quiz_attempts(id,quiz_id,student_id) VALUES ('${uid(32)}','${uid(50)}',auth.uid()); INSERT INTO quiz_answers VALUES ('${uid(32)}','${uid(72)}',true,100,'perfect') RETURNING coalesce(awarded_points::text,'none')`)).toContain("none");
  });
  it("teachers and administrators retain review of other students", () => {
    for (const n of [1,5]) expect(asUser(n, `SELECT reviews_attempt('${uid(31)}',auth.uid())`)).toContain("\nt\n");
    expect(asUser(1, `INSERT INTO quiz_answers VALUES ('${uid(31)}','${uid(73)}',true,8,'reviewed') RETURNING awarded_points`)).toContain("\n8\n");
  });
  it("approved co-teachers retain review of other students", () => {
    expect(asUser(7, `INSERT INTO quiz_attempts(id,quiz_id,student_id) VALUES ('${uid(32)}','${uid(51)}','${uid(2)}'); SELECT reviews_attempt('${uid(32)}',auth.uid())`)).toContain("\nt\n");
  });
  it("students and unrelated teachers cannot review attempts", () => {
    for (const n of [2,6]) expect(asUser(n, `SELECT reviews_attempt('${uid(31)}',auth.uid())`)).toContain("\nf\n");
  });
  it("review checks reject another caller's identity", () => {
    expect(asUser(2, `SELECT reviews_attempt('${uid(31)}','${uid(1)}')`)).toContain("\nf\n");
  });
  it("authoritative server answer grading remains supported", () => {
    expect(sql(`BEGIN; INSERT INTO quiz_answers VALUES ('${attempt}','${uid(74)}',true,10,'server') RETURNING awarded_points; ROLLBACK;`)).toContain("\n10\n");
  });
  it("authoritative server grading remains supported", () => {
    expect(sql(`BEGIN; UPDATE quiz_attempts SET score=100,max_score=100,status='graded' WHERE id='${attempt}' RETURNING score; ROLLBACK;`)).toContain("100");
  });
  it("actual assignment upload bytes enforce quota despite forged registration size", () => {
    expect(() => asUser(1, `INSERT INTO storage.objects(bucket_id,name,metadata) VALUES ('assignment-attachments','${uid(40)}/file','{"size":101}')`)).toThrow("Storage limit reached");
    expect(asUser(1, `INSERT INTO storage.objects(bucket_id,name,metadata) VALUES ('assignment-attachments','${uid(40)}/file','{"size":100}')`)).toContain("INSERT 0 1");
  });
  it("teachers cannot award rubric points to their own submissions", () => {
    expect(() => asUser(1, `INSERT INTO rubric_grades VALUES ('${uid(60)}',100,auth.uid())`)).toThrow("You cannot grade your own work");
    expect(asUser(1, `SELECT reviews_submission('${uid(60)}',auth.uid())`)).toContain("\nf\n");
  });
  it("administrators cannot bypass rubric self-award protection", () => {
    sql(`INSERT INTO submissions(id,assignment_id,student_id) VALUES ('${uid(62)}','${uid(40)}','${uid(5)}')`);
    expect(() => asUser(5, `INSERT INTO rubric_grades VALUES ('${uid(62)}',100,auth.uid())`)).toThrow("You cannot grade your own work");
  });
  it("existing rubric grades cannot be moved onto your own submission", () => {
    sql(`INSERT INTO rubric_grades VALUES ('${uid(61)}',8,'${uid(1)}')`);
    expect(() => asUser(1, `UPDATE rubric_grades SET submission_id='${uid(60)}'`)).toThrow("You cannot grade your own work");
  });
  it("rubric grading other students remains available", () => {
    expect(asUser(1, `SELECT reviews_submission('${uid(61)}',auth.uid()); INSERT INTO rubric_grades VALUES ('${uid(61)}',8,auth.uid())`)).toContain("\nt\n");
  });
  it("students and unrelated teachers cannot probe assignment storage", () => {
    for (const n of [2,6]) for (const size of [0,100,524288000]) {
      expect(() => asUser(n, `SELECT assert_assignment_upload_quota('${uid(40)}/file',${size})`)).toThrow("Not authorized to upload");
    }
  });
  it("approved co-teachers and administrators retain upload quota checks", () => {
    expect(asUser(7, `SELECT assert_assignment_upload_quota('${uid(43)}/file',100)`)).toContain("\nt\n");
    expect(asUser(5, `SELECT assert_assignment_upload_quota('${uid(40)}/file',100)`)).toContain("\nt\n");
  });
  it("new co-teacher codes use a longer secure code without replacing old codes", () => {
    const output = sql("SELECT public._new_co_teacher_code()");
    expect(output).toMatch(/^[0-9A-F]{16}$/);
    expect(sql("SELECT count(DISTINCT public._new_co_teacher_code()) FROM generate_series(1,100)")).toBe("100");
  });
});