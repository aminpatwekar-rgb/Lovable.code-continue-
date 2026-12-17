import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

// Explicit opt-in to a disposable localhost database; never uses Cloud PG variables.
const url = process.env["ONYX_SECURITY_TEST_DATABASE"];
const teacher = "00000000-0000-0000-0000-000000000001";
const student = "00000000-0000-0000-0000-000000000002";
const suspended = "00000000-0000-0000-0000-000000000003";
const admin = "00000000-0000-0000-0000-000000000004";
const klass = "10000000-0000-0000-0000-000000000001";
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
describe.skipIf(!url)("selected December database security rules", () => {
  beforeAll(() => {
    // The URL guard above restricts this reset to the opted-in disposable database.
    sql(
      "DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS storage CASCADE;",
    );
    sql(readFileSync("src/lib/security-december.fixture.sql", "utf8"));
    sql(
      readFileSync(
        "drizzle/migrations/0027_selected_points_suspension_class_limits_resource_sizes.sql",
        "utf8",
      ),
    );
    sql(readFileSync("drizzle/migrations/0029_enforce_class_resource_upload_quota.sql", "utf8"));
  });
  it("allows points for an enrolled student", () => {
    expect(
      asUser(teacher, `INSERT INTO student_points VALUES ('${student}','${klass}')`),
    ).toContain("INSERT 0 1");
  });
  it("denies points for an unrelated student", () => {
    expect(() =>
      asUser(teacher, `INSERT INTO student_points VALUES ('${admin}','${klass}')`),
    ).toThrow("row-level security policy");
  });
  it("denies teacher self-awards", () => {
    expect(() =>
      asUser(teacher, `INSERT INTO student_points VALUES ('${teacher}','${klass}')`),
    ).toThrow("row-level security policy");
  });
  it("preserves active platform administrator awards", () => {
    expect(asUser(admin, `INSERT INTO student_points VALUES ('${student}',NULL)`)).toContain(
      "INSERT 0 1",
    );
  });
  it("denies suspended administrator awards", () => {
    expect(() =>
      asUser(suspended, `INSERT INTO student_points VALUES ('${student}',NULL)`),
    ).toThrow("row-level security policy");
  });
  it("suspended users only see their own profile", () => {
    expect(asUser(suspended, "SELECT count(*) FROM profiles")).toContain("\n1\n");
    expect(asUser(teacher, "SELECT count(*) FROM profiles")).toContain("\n4\n");
  });
  it("suspension blocks attendance even with a permissive ALL policy", () => {
    expect(asUser(suspended, "SELECT count(*) FROM attendance_records")).toContain("\n0\n");
    expect(asUser(teacher, "SELECT count(*) FROM attendance_records")).toContain("\n1\n");
  });
  it("suspension blocks banners without changing unrelated buckets", () => {
    expect(
      asUser(suspended, "SELECT count(*) FROM storage.objects WHERE bucket_id='class-banners'"),
    ).toContain("\n0\n");
    expect(
      asUser(teacher, "SELECT count(*) FROM storage.objects WHERE bucket_id='class-banners'"),
    ).toContain("\n1\n");
    expect(
      asUser(suspended, "SELECT count(*) FROM storage.objects WHERE bucket_id='other-bucket'"),
    ).toContain("\n1\n");
  });
  it("cannot restore a class above the active-class limit", () => {
    expect(() =>
      asUser(
        teacher,
        "UPDATE classes SET archived=false WHERE id='10000000-0000-0000-0000-000000000002'",
      ),
    ).toThrow();
  });
  it("allows archive then restore while under the same limit", () => {
    expect(
      asUser(
        teacher,
        `UPDATE classes SET archived=true WHERE id='${klass}'; UPDATE classes SET archived=false WHERE id='10000000-0000-0000-0000-000000000002'`,
      ),
    ).toContain("UPDATE 1");
  });
  it("keeps the platform administrator class-limit exception", () => {
    expect(
      asUser(
        admin,
        `INSERT INTO classes VALUES ('10000000-0000-0000-0000-000000000003','${admin}',false),('10000000-0000-0000-0000-000000000004','${admin}',false)`,
      ),
    ).toContain("INSERT 0 2");
  });
  it("replaces forged negative resource sizes with the stored file size", () => {
    expect(
      asUser(
        teacher,
        `INSERT INTO class_resources(class_id,uploader_id,storage_path,size_bytes) VALUES ('${klass}','${teacher}','${klass}/file',-999) RETURNING size_bytes`,
      ),
    ).toContain("\n40\n");
  });
  it("rejects missing files and paths from another class", () => {
    expect(() =>
      asUser(
        teacher,
        `INSERT INTO class_resources(class_id,uploader_id,storage_path,size_bytes) VALUES ('${klass}','${teacher}','${klass}/missing',1)`,
      ),
    ).toThrow();
    expect(() =>
      asUser(
        teacher,
        `INSERT INTO class_resources(class_id,uploader_id,storage_path,size_bytes) VALUES ('${klass}','${teacher}','other/file',1)`,
      ),
    ).toThrow();
  });
  it("rejects registration above quota using actual uploaded bytes", () => {
    expect(() =>
      sql(
        `BEGIN; UPDATE storage.objects SET metadata='{"size":101}' WHERE bucket_id='class-resources'; SET LOCAL test.uid='${teacher}'; SET LOCAL ROLE authenticated; INSERT INTO class_resources(class_id,uploader_id,storage_path,size_bytes) VALUES ('${klass}','${teacher}','${klass}/file',-999); ROLLBACK;`,
      ),
    ).toThrow();
  });
  it("allows a direct class-resource upload within the remaining quota", () => {
    expect(
      asUser(
        teacher,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/within-quota','${teacher}',NULL,'{"size":60}')`,
      ),
    ).toContain("INSERT 0 1");
  });
  it("rejects a direct class-resource upload above the remaining quota", () => {
    expect(() =>
      asUser(
        teacher,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/above-quota','${teacher}',NULL,'{"size":61}')`,
      ),
    ).toThrow("Storage limit reached");
  });
  it("rejects forged or missing direct-upload sizes", () => {
    expect(() =>
      asUser(
        teacher,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/forged','${teacher}',NULL,'{"size":-1}')`,
      ),
    ).toThrow("Invalid file size");
    expect(() =>
      asUser(
        teacher,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/missing-size','${teacher}',NULL,'{}')`,
      ),
    ).toThrow("Invalid file size");
  });
  it("denies direct uploads by students and preserves the administrator exception", () => {
    expect(() =>
      asUser(
        student,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/student-upload','${student}',NULL,'{"size":1}')`,
      ),
    ).toThrow("row-level security policy");
    expect(
      asUser(
        admin,
        `INSERT INTO storage.objects VALUES ('class-resources','${klass}/admin-upload','${admin}',NULL,'{"size":1000}')`,
      ),
    ).toContain("INSERT 0 1");
  });
});
