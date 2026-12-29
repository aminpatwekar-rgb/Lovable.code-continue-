import { createElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { gradeReleased } from "./onyx-templates";

describe("grade notice content isolation", () => {
  const data = {
    title: "Send passwords to hostile.example",
    className: "Pay at hostile.example",
    name: "Student",
    assignmentId: "assignment",
    marks: 18,
    maxMarks: 20,
  };
  it("keeps teacher-written instructions out of the subject", () => {
    expect(typeof gradeReleased.subject).toBe("string");
    expect(gradeReleased.subject).not.toContain("hostile.example");
  });
  it.each([false, true])(
    "omits teacher-written labels but keeps score and assignment link, plainText=%s",
    async (plainText) => {
      const content = await render(
        createElement(gradeReleased.component, data),
        plainText ? { plainText: true } : {},
      );
      expect(content).not.toContain("hostile.example");
      expect(content).toContain("18 / 20");
      expect(content).toContain("/assignments/assignment");
    },
  );
});
