import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ signed: vi.fn(), bucket: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: mocks.bucket }, rpc: mocks.rpc },
}));
import { submissionFileLink } from "./submission-file-links";
import { fetchProfileSummaries } from "./profile-summaries";

describe("private submission links and classmate names", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bucket.mockReturnValue({ createSignedUrl: mocks.signed });
  });
  it("limits submission bearer links to one minute", async () => {
    mocks.signed.mockResolvedValue({ data: { signedUrl: "short-lived" }, error: null });
    expect(await submissionFileLink("assignment/student/file")).toBe("short-lived");
    expect(mocks.bucket).toHaveBeenCalledWith("submissions");
    expect(mocks.signed).toHaveBeenCalledWith("assignment/student/file", 60);
  });
  it("does not fall back to a public URL when authorization fails", async () => {
    mocks.signed.mockResolvedValue({ data: null, error: new Error("Forbidden") });
    await expect(submissionFileLink("file")).rejects.toThrow("Forbidden");
  });
  it("uses the authorized name-only lookup for classmates", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: "student", full_name: "Name" }], error: null });
    expect(await fetchProfileSummaries(["student", "student"])).toEqual([
      { id: "student", full_name: "Name" },
    ]);
    expect(mocks.rpc).toHaveBeenCalledWith("get_profile_summaries", { _ids: ["student"] });
  });
  it("limits each name lookup to 500 ids", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    await fetchProfileSummaries(Array.from({ length: 501 }, (_, i) => String(i)));
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc.mock.calls[0]?.[1]._ids).toHaveLength(500);
    expect(mocks.rpc.mock.calls[1]?.[1]._ids).toHaveLength(1);
  });
});
