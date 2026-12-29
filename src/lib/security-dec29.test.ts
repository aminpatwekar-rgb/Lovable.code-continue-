import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env["ONYX_SECURITY_TEST_DATABASE"];
const uid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function sql(query: string) {
  if (!url || !/^postgresql:\/\/[^/]+@127\.0\.0\.1:55432\/onyx_security_test$/.test(url))
    throw new Error("Disposable localhost database required");
  return execFileSync("psql", [url, "-X", "-v", "ON_ERROR_STOP=1", "-At"], {
    input: query,
    encoding: "utf8",
    env: { ...process.env, PGSSLMODE: "disable" },
  }).trim();
}
const asUser = (n: number, query: string) =>
  sql(`BEGIN; SET LOCAL test.uid='${uid(n)}'; SET LOCAL ROLE authenticated; ${query}; ROLLBACK;`);
const path = (n: number, assignment = 30) => `${uid(assignment)}/${uid(n)}/page.png`;

describe.skipIf(!url)("selected December 29 security rules", () => {
  beforeAll(() => {
    sql(
      "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS storage CASCADE;",
    );
    sql(readFileSync("src/lib/security-dec29.fixture.sql", "utf8"));
    sql(
      readFileSync(
        "drizzle/migrations/0042_selected_integrity_and_private_profile_guards.sql",
        "utf8",
      ),
    );
    sql(readFileSync("drizzle/migrations/0043_selected_policy_identity_initplans.sql", "utf8"));
    sql(`INSERT INTO profiles(id,full_name,is_active,institution) VALUES ${[1, 2, 3, 4, 5].map((n) => `('${uid(n)}','Name ${n}',${n !== 4},'Private institution')`).join(",")};
      INSERT INTO classes(id,teacher_id,name) VALUES ('${uid(10)}','${uid(1)}','Class'),('${uid(11)}','${uid(4)}','Suspended'),('${uid(12)}','${uid(5)}','Other');
      INSERT INTO class_members VALUES ('${uid(10)}','${uid(2)}','student'),('${uid(10)}','${uid(3)}','student');
      INSERT INTO submissions VALUES ('${uid(31)}','${uid(30)}','${uid(2)}','in_progress'),('${uid(32)}','${uid(33)}','${uid(2)}','submitted');
      INSERT INTO quiz_attempts VALUES ('${uid(40)}','${uid(41)}','${uid(2)}','in_progress',NULL);
      INSERT INTO storage.objects(bucket_id,name) VALUES ('submissions','${path(2)}'),('submissions','${path(3)}'),('submissions','${path(2, 33)}');`);
  });
  it("binds quiz incidents to the actual attempt quiz", () => {
    expect(() =>
      asUser(2, `INSERT INTO quiz_violations VALUES ('${uid(40)}','${uid(42)}','${uid(2)}')`),
    ).toThrow("row-level security");
    expect(
      asUser(2, `INSERT INTO quiz_violations VALUES ('${uid(40)}','${uid(41)}','${uid(2)}')`),
    ).toContain("INSERT 0 1");
  });
  it("rejects calendar posting to unrelated classes", () =>
    expect(() =>
      asUser(2, `INSERT INTO calendar_events(owner_id,class_id) VALUES ('${uid(2)}','${uid(12)}')`),
    ).toThrow("row-level security"));
  it("keeps personal and enrolled-class calendar events", () => {
    for (const classId of ["NULL", `'${uid(10)}'`])
      expect(
        asUser(2, `INSERT INTO calendar_events(owner_id,class_id) VALUES ('${uid(2)}',${classId})`),
      ).toContain("INSERT 0 1");
  });
  it("rejects moving a personal event into an unrelated class", () =>
    expect(() =>
      asUser(
        2,
        `INSERT INTO calendar_events(owner_id) VALUES ('${uid(2)}'); UPDATE calendar_events SET class_id='${uid(12)}'`,
      ),
    ).toThrow("row-level security"));
  it("rejects attendance for a nonmember", () =>
    expect(() =>
      asUser(
        1,
        `INSERT INTO attendance_records(class_id,student_id,marked_by) VALUES ('${uid(10)}','${uid(4)}','${uid(1)}')`,
      ),
    ).toThrow("row-level security"));
  it("keeps attendance for an enrolled student", () =>
    expect(
      asUser(
        1,
        `INSERT INTO attendance_records(class_id,student_id,marked_by) VALUES ('${uid(10)}','${uid(2)}','${uid(1)}')`,
      ),
    ).toContain("INSERT 0 1"));
  it("rejects another student's file metadata", () =>
    expect(() =>
      asUser(
        2,
        `INSERT INTO submission_files(submission_id,storage_path) VALUES ('${uid(31)}','${path(3)}')`,
      ),
    ).toThrow("File must belong"));
  it("rejects a file from another assignment", () =>
    expect(() =>
      asUser(
        2,
        `INSERT INTO submission_files(submission_id,storage_path) VALUES ('${uid(31)}','${path(2, 33)}')`,
      ),
    ).toThrow("File must belong"));
  it("rejects metadata for a nonexistent object", () =>
    expect(() =>
      asUser(
        2,
        `INSERT INTO submission_files(submission_id,storage_path) VALUES ('${uid(31)}','${uid(30)}/${uid(2)}/missing.png')`,
      ),
    ).toThrow("File must belong"));
  it("keeps registering an owned draft file", () =>
    expect(
      asUser(
        2,
        `INSERT INTO submission_files(submission_id,storage_path) VALUES ('${uid(31)}','${path(2)}')`,
      ),
    ).toContain("INSERT 0 1"));
  for (const status of ["submitted", "late", "reviewed", "completed"]) {
    it(`locks stored files after ${status}`, () => {
      expect(
        asUser(
          2,
          `UPDATE submissions SET status='${status}' WHERE id='${uid(31)}'; UPDATE storage.objects SET name=name WHERE name='${path(2)}'; DELETE FROM storage.objects WHERE name='${path(2)}'`,
        ),
      ).toContain("UPDATE 0\nDELETE 0");
    });
  }
  for (const status of ["in_progress", "returned"]) {
    it(`keeps file changes for ${status}`, () =>
      expect(
        asUser(
          2,
          `UPDATE submissions SET status='${status}' WHERE id='${uid(31)}'; UPDATE storage.objects SET name=name WHERE name='${path(2)}'; DELETE FROM storage.objects WHERE name='${path(2)}'`,
        ),
      ).toContain("UPDATE 1\nDELETE 1"));
  }
  it("blocks new uploads to locked submissions", () =>
    expect(() =>
      asUser(
        2,
        `INSERT INTO storage.objects(bucket_id,name) VALUES ('submissions','${uid(33)}/${uid(2)}/extra.png')`,
      ),
    ).toThrow("row-level security"));
  it("blocks suspended teachers editing classes", () =>
    expect(asUser(4, `UPDATE classes SET name='Changed' WHERE id='${uid(11)}'`)).toContain(
      "UPDATE 0",
    ));
  it("keeps active teacher class edits", () =>
    expect(asUser(1, `UPDATE classes SET name='Changed' WHERE id='${uid(10)}'`)).toContain(
      "UPDATE 1",
    ));
  it("blocks suspended profile edits", () =>
    expect(asUser(4, `UPDATE profiles SET full_name='Changed' WHERE id='${uid(4)}'`)).toContain(
      "UPDATE 0",
    ));
  it("keeps active profile edits", () =>
    expect(asUser(2, `UPDATE profiles SET full_name='Changed' WHERE id='${uid(2)}'`)).toContain(
      "UPDATE 1",
    ));
  for (const table of ["profiles", "classes"]) {
    it(`pins ${table} creation dates`, () => {
      const id = table === "profiles" ? uid(1) : uid(10);
      expect(
        asUser(
          1,
          `UPDATE ${table} SET created_at='2000-01-01' WHERE id='${id}'; SELECT created_at>'2020-01-01' FROM ${table} WHERE id='${id}'`,
        ),
      ).toContain("\nt\n");
    });
  }
  it("stamps paste warnings with the database clock", () =>
    expect(
      asUser(
        2,
        `INSERT INTO paste_violations(submission_id,student_id,occurred_at) VALUES ('${uid(31)}','${uid(2)}','2000-01-01'); SELECT occurred_at>'2020-01-01' FROM paste_violations`,
      ),
    ).toContain("\nt\n"));
  it("stamps the first quiz submission and ignores subsequent timestamp rewrites", () =>
    expect(
      asUser(
        2,
        `UPDATE quiz_attempts SET status='submitted',submitted_at='2000-01-01'; UPDATE quiz_attempts SET submitted_at='2001-01-01'; SELECT submitted_at>'2020-01-01' FROM quiz_attempts`,
      ),
    ).toContain("\nt\n"));
  it("does not allow premature quiz submission timestamps", () =>
    expect(
      asUser(
        2,
        `UPDATE quiz_attempts SET submitted_at='2000-01-01'; SELECT submitted_at IS NULL FROM quiz_attempts`,
      ),
    ).toContain("\nt\n"));
  it("hides classmate private profiles but keeps their names", () => {
    expect(asUser(2, `SELECT count(*) FROM profiles WHERE id='${uid(3)}'`)).toContain("\n0\n");
    expect(
      asUser(2, `SELECT full_name FROM get_profile_summaries(ARRAY['${uid(3)}'::uuid])`),
    ).toContain("Name 3");
  });
  it("denies unrelated profile summaries", () =>
    expect(
      asUser(2, `SELECT count(*) FROM get_profile_summaries(ARRAY['${uid(5)}'::uuid])`),
    ).toContain("\n0\n"));
  it("preserves teacher and administrator profile access", () => {
    for (const n of [1, 5])
      expect(asUser(n, `SELECT count(*) FROM profiles WHERE id='${uid(2)}'`)).toContain("\n1\n");
  });
});
