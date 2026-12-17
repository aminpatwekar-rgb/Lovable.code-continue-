import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const orderId = z.string().regex(/^order_[A-Za-z0-9]+$/);
const webhookSchema = z
  .object({
    payload: z
      .object({
        payment: z
          .object({ entity: z.object({ order_id: orderId }).passthrough() })
          .passthrough()
          .optional(),
        order: z
          .object({ entity: z.object({ id: orderId }).passthrough() })
          .passthrough()
          .optional(),
      })
      .passthrough(),
  })
  .passthrough();

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const receivedBytes = Buffer.from(signature, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return (
    receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes)
  );
}

export function razorpayOrderIdFromWebhook(input: unknown): string | null {
  const parsed = webhookSchema.safeParse(input);
  if (!parsed.success) return null;
  return (
    parsed.data.payload.payment?.entity.order_id ?? parsed.data.payload.order?.entity.id ?? null
  );
}
