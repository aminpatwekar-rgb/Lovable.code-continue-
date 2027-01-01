import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_JAN1_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55434\/onyx_security_jan1$/.test(url)) {
    throw new Error("Security tests require the opted-in disposable localhost database");
  }
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query, encoding: "utf8", env: { ...process.env, PGSSLMODE: "disable" },
  }).trim();
}
function asUser(n: number, query: string) {
  return sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`);
}

describe.skipIf(!url)("selected January 1 classroom safeguards", () => {
  beforeAll(() => {
    sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS storage CASCADE;");
    sql(readFileSync("src/lib/security-jan1.fixture.sql", "utf8"));
    sql(readFileSync("drizzle/migrations/0048_selected_resource_invite_quiz_and_event_integrity.sql", "utf8"));
    sql(`INSERT INTO profiles VALUES ('${uid(1)}',true),('${uid(2)}',true),('${uid(3)}',false),('${uid(4)}',true);
      INSERT INTO user_roles VALUES ('${uid(1)}','teacher'),('${uid(2)}','student'),('${uid(4)}','admin');
      INSERT INTO classes VALUES ('${uid(10)}','${uid(1)}','OLDCODE',NULL);
      INSERT INTO class_members VALUES ('${uid(10)}','${uid(2)}'),('${uid(10)}','${uid(3)}');
      INSERT INTO class_resources VALUES ('${uid(20)}','${uid(10)}','${uid(10)}/kept.pdf');
      INSERT INTO storage.objects VALUES ('${uid(21)}','class-resources','${uid(10)}/kept.pdf'),('${uid(22)}','class-resources','${uid(10)}/removed.pdf');
      INSERT INTO quizzes VALUES ('${uid(30)}','${uid(10)}','${uid(1)}',true,true),('${uid(31)}','${uid(10)}','${uid(1)}',true,false),('${uid(32)}','${uid(10)}','${uid(1)}',false,false);
      INSERT INTO quiz_questions VALUES ('${uid(40)}','${uid(30)}','Archived',1),('${uid(41)}','${uid(31)}','Visible',1);
      INSERT INTO submissions(id,student_id) VALUES ('${uid(50)}','${uid(2)}');
      INSERT INTO paste_violations(submission_id,student_id) VALUES ('${uid(50)}','${uid(2)}');`);
  });

  it("keeps registered files readable and denies orphaned files", () => {
    expect(asUser(2, "SELECT count(*) FROM storage.objects")).toContain("\n1\n");
    expect(sql(`BEGIN; DELETE FROM class_resources WHERE id='${uid(20)}'; SET LOCAL test.uid='${uid(2)}'; SET LOCAL ROLE authenticated; SELECT count(*) FROM storage.objects; ROLLBACK;`)).toContain("\n0\n");
  });
  it("keeps suspended students from reading registered files", () => {
    expect(asUser(3, "SELECT count(*) FROM storage.objects")).toContain("\n0\n");
  });
  it("rotates invitations on ownership change without removing members", () => {
    expect(sql(`BEGIN; UPDATE classes SET teacher_id='${uid(4)}' WHERE id='${uid(10)}'; SELECT join_code<>'OLDCODE' AND length(join_code)=32 FROM classes; SELECT count(*) FROM class_members; ROLLBACK;`)).toContain("\nt\n2\n");
  });
  it("does not rotate invitations on unrelated changes", () => {
    expect(sql(`BEGIN; UPDATE classes SET teacher_id=teacher_id; SELECT join_code FROM classes; ROLLBACK;`)).toContain("\nOLDCODE\n");
  });
  it("hides archived and draft quizzes from students", () => {
    expect(asUser(2, "SELECT count(*) FROM quizzes")).toContain("\n1\n");
  });
  it("hides archived questions through the student question function", () => {
    expect(asUser(2, `SELECT count(*) FROM get_quiz_questions_for_student('${uid(30)}')`)).toContain("\n0\n");
    expect(asUser(2, `SELECT prompt FROM get_quiz_questions_for_student('${uid(31)}')`)).toContain("\nVisible\n");
  });
  it("preserves teaching and administrator access to archived quizzes", () => {
    expect(asUser(1, "SELECT count(*) FROM quizzes")).toContain("\n3\n");
    expect(asUser(4, `SELECT count(*) FROM get_quiz_questions_for_student('${uid(30)}')`)).toContain("\n1\n");
  });
  it("ignores forged copy-attempt totals without blocking work saves", () => {
    expect(asUser(2, `UPDATE submissions SET paste_violation_count=0,typed_content='Saved work' WHERE id='${uid(50)}' RETURNING paste_violation_count,typed_content`)).toContain("\n1|Saved work\n");
    expect(asUser(2, `UPDATE submissions SET paste_violation_count=999 WHERE id='${uid(50)}' RETURNING paste_violation_count`)).toContain("\n1\n");
  });
  it("increments totals from recorded events", () => {
    expect(asUser(2, `INSERT INTO paste_violations(submission_id,student_id) VALUES ('${uid(50)}','${uid(2)}'); SELECT paste_violation_count FROM submissions`)).toContain("\n2\n");
  });
  it("does not let students delete recorded events", () => {
    expect(asUser(2, "DELETE FROM paste_violations; SELECT paste_violation_count FROM submissions")).toContain("DELETE 0\n1");
  });
  it("preserves authorized event cleanup and refreshes totals", () => {
    expect(asUser(4, "DELETE FROM paste_violations; SELECT paste_violation_count FROM submissions")).toContain("DELETE 1\n0");
  });
  it("uses the server clock and preserves original comment times", () => {
    expect(asUser(2, `INSERT INTO comments(id,author_id,created_at) VALUES ('${uid(60)}','${uid(2)}','2000-01-01'); UPDATE comments SET created_at='2001-01-01' WHERE id='${uid(60)}'; SELECT created_at>'2020-01-01' FROM comments WHERE id='${uid(60)}'`)).toContain("\nt\n");
  });
});