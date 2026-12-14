import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { collections } from "@/lib/server/mongodb";
import { conflict } from "@/lib/server/http";
import type { PaymentStatus } from "@/lib/shop-config";
import type { OrderDoc } from "@/lib/server/db-types";

/**
 * Allowed payment-status moves. Anything else is rejected, so e.g. an unpaid
 * order can't be "refunded" and a refund can't be undone by flipping it back.
 */
const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["paid", "failed"],
  failed: ["pending", "paid"],
  paid: ["refunded"],
  refunded: [],
};

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus) {
  if (from === to) return;
  if (!PAYMENT_TRANSITIONS[from].includes(to)) {
    throw conflict("invalid_transition", `Payment can't go from “${from}” to “${to}”.`);
  }
}

/**
 * Writes the ledger row for a payment-status change (inside the caller's
 * transaction). Only real money movements are recorded: paid (+) and refunded (−).
 */
export async function recordPaymentChange(
  order: OrderDoc,
  to: PaymentStatus,
  opts: { actorId: ObjectId | null; reference?: string | null; note?: string | null; session?: ClientSession },
) {
  if (to === order.paymentStatus || (to !== "paid" && to !== "refunded")) return;
  const { transactions } = await collections();
  await transactions.insertOne(
    {
      _id: new ObjectId(),
      type: to === "paid" ? "payment" : "refund",
      amount: to === "paid" ? order.total : -order.total,
      currency: order.currency,
      orderId: order._id,
      orderNumber: order.orderNumber,
      method: opts.reference && order.paymentMethod !== "cod" ? "gateway" : order.paymentMethod,
      reference: opts.reference ?? null,
      note: opts.note ?? null,
      createdBy: opts.actorId,
      createdAt: new Date(),
    },
    { session: opts.session },
  );
}
