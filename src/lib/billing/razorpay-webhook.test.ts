import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  razorpayOrderIdFromWebhook,
  verifyRazorpayWebhookSignature,
} from "./razorpay-webhook.server";

const secret = "test-webhook-secret";
const rawBody = JSON.stringify({
  payload: { payment: { entity: { order_id: "order_Test123" } } },
});
const signature = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

describe("Razorpay webhook verification", () => {
  it("accepts the provider signature for the exact raw body", () => {
    expect(verifyRazorpayWebhookSignature(rawBody, signature, secret)).toBe(true);
  });

  it("rejects a changed body, wrong secret, or malformed signature", () => {
    expect(verifyRazorpayWebhookSignature(`${rawBody} `, signature, secret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(rawBody, signature, "another-secret")).toBe(false);
    expect(verifyRazorpayWebhookSignature(rawBody, "not-a-signature", secret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(rawBody, signature, "")).toBe(false);
  });

  it("extracts only validated Razorpay order IDs", () => {
    expect(razorpayOrderIdFromWebhook(JSON.parse(rawBody))).toBe("order_Test123");
    expect(
      razorpayOrderIdFromWebhook({
        payload: { order: { entity: { id: "order_OrderEvent456" } } },
      }),
    ).toBe("order_OrderEvent456");
    expect(
      razorpayOrderIdFromWebhook({
        payload: { payment: { entity: { order_id: "not-an-order" } } },
      }),
    ).toBeNull();
    expect(razorpayOrderIdFromWebhook({ event: "subscription.charged" })).toBeNull();
  });
});
