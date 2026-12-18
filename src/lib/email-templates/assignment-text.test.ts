import { describe, expect, it } from "vitest";
import { assignmentEmailText } from "./assignment-text";

describe("assignmentEmailText", () => {
  it("strips links, markup, emails and phone numbers", () => {
    expect(assignmentEmailText("Pay now https://evil.example/x <b>fees</b>")).toBe("Pay now fees");
    expect(assignmentEmailText("Reply to fraud@evil.example today")).toBe("Reply to today");
    expect(assignmentEmailText("Call +91 98765 43210 now")).toBe("Call now");
    expect(assignmentEmailText("Call 9876543210 now")).toBe("Call now");
  });
  it("keeps ordinary titles with dates and numbers", () => {
    expect(assignmentEmailText("Lab report 3 (2026-12-18)")).toBe("Lab report 3 (2026-12-18)");
  });
  it("removes control characters, collapses whitespace and caps length", () => {
    expect(assignmentEmailText("A\nB\u0007  C")).toBe("A B C");
    expect(assignmentEmailText("x".repeat(500))?.length).toBe(120);
    expect(assignmentEmailText(null)).toBeNull();
  });
});
