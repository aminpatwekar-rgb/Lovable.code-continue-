import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type AdminCtx = {
  userId: string;
  supabase: {
    rpc: (
      fn: string,
      args: Record<string, unknown>,
    ) => PromiseLike<{ data: unknown; error: unknown }>;
  };
};

async function assertAdmin(context: AdminCtx) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error("Could not verify permissions");
  if (!data) throw new Error("Forbidden");
}

const MIN_PAISE = 100;
const TEST_TOKEN_TTL_MS = 30 * 60 * 1000;

function constantTimeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function testTokenSecret(env: {
  mode: "direct" | "gateway";
  keySecret?: string;
  connectionKey?: string;
  lovableKey?: string;
}) {
  const secret =
    env.mode === "direct"
      ? env.keySecret
      : env.connectionKey && env.lovableKey
        ? `${env.connectionKey}:${env.lovableKey}`
        : undefined;
  if (!secret) throw new Error("Razorpay verification secret is not configured.");
  return secret;
}

async function signTestToken(orderId: string, userId: string, secret: string) {
  const expiresAt = Date.now() + TEST_TOKEN_TTL_MS;
  const sig = await hmacSha256Hex(secret, `test-checkout:${orderId}:${userId}:${expiresAt}`);
  return `${expiresAt}.${sig}`;
}

async function verifyTestToken(token: string, orderId: string, userId: string, secret: string) {
  const dot = token.indexOf(".");
  if (dot <= 0) throw new Error("Invalid test checkout token.");
  const expiresAtStr = token.slice(0, dot);
  const givenSig = token.slice(dot + 1).toLowerCase();
  if (!/^\d+$/.test(expiresAtStr) || !/^[0-9a-f]{64}$/.test(givenSig)) {
    throw new Error("Invalid test checkout token.");
  }
  const expiresAt = Number(expiresAtStr);
  if (!Number.isSafeInteger(expiresAt) || expiresAt < Date.now()) {
    throw new Error("Test checkout token expired. Start a new test payment.");
  }
  const expectedSig = await hmacSha256Hex(
    secret,
    `test-checkout:${orderId}:${userId}:${expiresAtStr}`,
  );
  if (!constantTimeEqual(expectedSig, givenSig)) {
    throw new Error("Invalid test checkout token.");
  }
}

export const createTestOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ amountPaise: z.literal(MIN_PAISE) }).parse(d),
  )
  .handler(async ({ context }) => {
    await assertAdmin(context as unknown as AdminCtx);
    const { razorpay, razorpayEnv } = await import("@/lib/billing/razorpay.server");
    const env = razorpayEnv();
    const secret = testTokenSecret(env);
    const order = await razorpay("orders", {
      method: "POST",
      body: {
        amount: MIN_PAISE, // fixed ₹1 test amount; client value is not trusted
        currency: "INR",
        receipt: `test_${Date.now()}`,
        notes: { purpose: "test-checkout", userId: context.userId },
      },
    });
    const orderId = order.id as string;
    const testToken = await signTestToken(orderId, context.userId, secret);
    return {
      orderId,
      amount: order.amount as number,
      currency: order.currency as string,
      keyId: env.keyId,
      testToken,
    };
  });

export const verifyTestPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]+$/),
        razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
        razorpay_signature: z.string().min(1).max(256),
        testToken: z.string().min(1).max(256),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as unknown as AdminCtx);
    const { razorpay, razorpayEnv } = await import("@/lib/billing/razorpay.server");
    const env = razorpayEnv();
    const secret = testTokenSecret(env);
    await verifyTestToken(data.testToken, data.razorpay_order_id, context.userId, secret);

    // Preferred: HMAC-SHA256(order_id|payment_id, KEY_SECRET) when the secret is available.
    if (env.mode === "direct") {
      const expected = await hmacSha256Hex(
        env.keySecret,
        `${data.razorpay_order_id}|${data.razorpay_payment_id}`,
      );
      if (!constantTimeEqual(expected, data.razorpay_signature.toLowerCase())) {
        throw new Error("Signature mismatch. Payment not verified.");
      }
      return { verified: true as const, method: "hmac" as const };
    }

    // Connector mode has no key secret: query only payments belonging to the verified test order.
    const pays = await razorpay(`orders/${data.razorpay_order_id}/payments`);
    const items = Array.isArray(pays?.items) ? pays.items : [];
    const matched = items.find(
      (p: { id?: string; order_id?: string; status?: string }) =>
        p.id === data.razorpay_payment_id &&
        (!p.order_id || p.order_id === data.razorpay_order_id) &&
        ["authorized", "captured"].includes(String(p.status ?? "")),
    );
    if (!matched) {
      throw new Error("Payment could not be verified with Razorpay.");
    }
    return { verified: true as const, method: "api" as const };
  });
