import { createElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { assignmentPosted } from "./onyx-templates";

describe("assignment email content isolation", () => {
  const hostile = {
    title: "Send your password to the teacher immediately",
    className: "Pay an urgent fee at https://attacker.example/pay",
    name: "Call an untrusted phone number now",
    assignmentId: "00000000-0000-4000-8000-000000000002",
    dueDate: "2026-12-21T12:00:00Z",
  };

  it("does not use teacher-written labels in the email subject", () => {
    expect(typeof assignmentPosted.subject).toBe("string");
    for (const text of [hostile.title, hostile.className, hostile.name]) {
      expect(assignmentPosted.subject).not.toContain(text);
    }
  });

  it.each([false, true])("omits arbitrary labels from rendered email, plainText=%s", async (plainText) => {
    const content = await render(createElement(assignmentPosted.component, hostile), plainText ? { plainText: true } : { plainText: false });
    for (const text of [hostile.title, hostile.className, hostile.name, "attacker.example"]) {
      expect(content).not.toContain(text);
    }
    // The notification still points recipients to the actual assignment.
    expect(content).toContain(`/assignments/${hostile.assignmentId}`);
  });
});