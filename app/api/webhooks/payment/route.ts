import type { NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { getEnv } from "@/env";
import { ApiError, handler, json } from "@/lib/server/http";
import { collections, mongoClient } from "@/lib/server/mongodb";
import { assertPaymentTransition, recordPaymentChange } from "@/lib/server/repos/ledger";

/**
 * POST /api/webhooks/payment — provider-agnostic skeleton for an online
 * gateway (SSLCommerz, bKash, etc. — confirm merchant eligibility first).
 *
 *  1. Verify the HMAC signature over the RAW body before parsing anything.
 *  2. Deduplicate by provider event id (webhooks are delivered at-least-once).
 *  3. Update payment status only from this server-verified source — never
 *     because the browser reached a success page.
 *
 * Adapt the signature header and payload mapping to the chosen provider, and
 * where the provider offers it, also call its "validate transaction" API.
 */
const payloadSchema = z.object({
  eventId: z.string().min(1).max(200),
  orderNumber: z.string().min(1).max(40),
  status: z.enum(["paid", "failed", "refunded"]),
  amount: z.number().int().nonnegative(),
  providerRef: z.string().max(200),
});

export const POST = handler(
  async (req: NextRequest) => {
    const secret = getEnv().PAYMENT_WEBHOOK_SECRET;
    if (!secret) throw new ApiError(503, "not_configured", "Payment webhooks are not configured");

    const raw = await req.text();
    const signature = req.headers.get("x-signature") ?? "";
    const expected = createHmac("sha256", secret).update(raw).digest("hex");
    const a = Buffer.from(signature, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ApiError(401, "invalid_signature", "Invalid webhook signature");
    }

    const event = payloadSchema.parse(JSON.parse(raw));
    const { webhookEvents, orders } = await collections();
    try {
      await webhookEvents.insertOne({ _id: event.eventId, provider: "gateway", receivedAt: new Date(), payload: event });
    } catch (err) {
      if (err instanceof MongoServerError && err.code === 11000) return json({ ok: true, duplicate: true });
      throw err;
    }

    const order = await orders.findOne({ orderNumber: event.orderNumber });
    if (!order) throw new ApiError(404, "not_found", "Unknown order");
    if (event.status === "paid" && event.amount !== order.total) {
      // Amount mismatch is a red flag — don't mark as paid; flag for review.
      console.error(`[webhook] amount mismatch for ${order.orderNumber}`);
      throw new ApiError(422, "amount_mismatch", "Amount does not match order total");
    }

    if (order.paymentStatus === event.status) return json({ ok: true, unchanged: true });
    try {
      assertPaymentTransition(order.paymentStatus, event.status);
    } catch {
      // e.g. a late "paid" after a refund: acknowledge (so the gateway stops
      // retrying) but don't corrupt the books; flag for manual review.
      console.error(`[webhook] ignored ${order.paymentStatus} → ${event.status} for ${order.orderNumber}`);
      return json({ ok: true, ignored: true });
    }

    // Order + ledger change together, so finance always reconciles with orders.
    const session = (await mongoClient()).startSession();
    try {
      await session.withTransaction(async () => {
        const res = await orders.updateOne(
          { _id: order._id, paymentStatus: order.paymentStatus },
          { $set: { paymentStatus: event.status, paymentRef: event.providerRef, updatedAt: new Date() } },
          { session },
        );
        if (res.matchedCount !== 1) throw new ApiError(409, "order_changed", "Order changed concurrently");
        await recordPaymentChange(order, event.status, { actorId: null, reference: event.providerRef, session });
      });
    } finally {
      await session.endSession();
    }
    return json({ ok: true });
  },
  // Server-to-server call: there is no browser Origin to check; the HMAC is the auth.
  { skipOriginCheck: true },
);
