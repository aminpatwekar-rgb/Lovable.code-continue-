import { createFileRoute } from "@tanstack/react-router";
import {
  razorpayOrderIdFromWebhook,
  verifyRazorpayWebhookSignature,
} from "@/lib/billing/razorpay-webhook.server";

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawBody = await request.text();
        const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
        if (!secret) {
          console.error("Razorpay webhook secret is not configured");
          return new Response("unavailable", { status: 503 });
        }
        const signature = request.headers.get("x-razorpay-signature") ?? "";
        if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let body: unknown;
        try {
          body = JSON.parse(rawBody);
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }
        const rzpOrderId = razorpayOrderIdFromWebhook(body);
        if (!rzpOrderId) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: order } = await supabaseAdmin
          .from("payment_orders")
          .select("id")
          .eq("razorpay_order_id", rzpOrderId)
          .maybeSingle();
        if (!order) return new Response("ok");
        try {
          const { confirmOrder } = await import("@/lib/billing/razorpay.server");
          await confirmOrder(order.id);
          return new Response("ok");
        } catch (e) {
          console.error("razorpay webhook confirm failed", e);
          return new Response("retry", { status: 500 });
        }
      },
    },
  },
});
