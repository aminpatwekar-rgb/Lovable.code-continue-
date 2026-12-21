import { describe, expect, it } from "vitest";
import { hasVerifiedInvitationEmail } from "./institution-admin-verification";

describe("institution administrator invitation email proof", () => {
  it("rejects an unconfirmed existing account", () => {
    expect(hasVerifiedInvitationEmail({ email: "owner@example.test" }, "owner@example.test")).toBe(false);
  });
  it("rejects stale or mismatched profile emails", () => {
    expect(hasVerifiedInvitationEmail({ email: "other@example.test", email_confirmed_at: "confirmed" }, "owner@example.test")).toBe(false);
  });
  it("accepts a confirmed matching mailbox", () => {
    expect(hasVerifiedInvitationEmail({ email: "OWNER@example.test", email_confirmed_at: "confirmed" }, "owner@example.test")).toBe(true);
  });
  it("rejects unproven Microsoft email claims even when auth marked them confirmed", () => {
    expect(hasVerifiedInvitationEmail({ email: "owner@example.test", email_confirmed_at: "confirmed", identities: [{ provider: "azure", identity_data: { email_verified: false } }] }, "owner@example.test")).toBe(false);
  });
  it("accepts Microsoft's verified domain-owner claim", () => {
    expect(hasVerifiedInvitationEmail({ email: "owner@example.test", email_confirmed_at: "confirmed", identities: [{ provider: "azure", identity_data: { xms_edov: true } }] }, "owner@example.test")).toBe(true);
  });
});