import "server-only";
import { randomBytes } from "node:crypto";
import { MongoServerError, ObjectId, type ClientSession } from "mongodb";
import { revalidateTag } from "next/cache";
import { collections, mongoClient } from "@/lib/server/mongodb";
import { ApiError, conflict } from "@/lib/server/http";
import { priceCart } from "@/lib/server/pricing";
import { findCart } from "@/lib/server/repos/carts";
import { CATALOG_TAG, productTag, syncProductAggregates } from "@/lib/server/repos/catalog";
import { CURRENCY, type OrderStatus } from "@/lib/shop-config";
import { assertPaymentTransition, recordPaymentChange } from "@/lib/server/repos/ledger";
import type { OrderDoc, UserDoc } from "@/lib/server/db-types";
import type { CheckoutInput } from "@/lib/validation";

function generateOrderNumber() {
  const d = new Date();
  const date = `${d.getUTCFullYear() % 100}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `SF-${date}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

class CheckoutAbort extends Error {
  constructor(public apiError: ApiError) {
    super(apiError.message);
  }
}

/**
 * Places an order. Guarantees:
 *  - Idempotent: (userId, idempotencyKey) is unique, so retries / double
 *    clicks return the original order instead of creating a duplicate.
 *  - Prices, discounts and fees are recomputed here; nothing from the client.
 *  - Inventory is decremented with conditional updates (stock >= qty) inside a
 *    transaction — overselling is impossible even under concurrency.
 *  - Promo global and per-customer limits are enforced in the same transaction.
 */
export async function placeOrder(user: UserDoc, input: CheckoutInput): Promise<{ order: OrderDoc; created: boolean }> {
  try {
    return await placeOrderOnce(user, input);
  } catch (err) {
    // A concurrent request with the same key may have won while this one was
    // in flight (it then sees an empty/changed cart). Same key → same order.
    if (err instanceof ApiError && err.status === 409) {
      const { orders } = await collections();
      const winner = await orders.findOne({ userId: user._id, idempotencyKey: input.idempotencyKey });
      if (winner) return { order: winner, created: false };
    }
    throw err;
  }
}

async function placeOrderOnce(user: UserDoc, input: CheckoutInput): Promise<{ order: OrderDoc; created: boolean }> {
  const { orders, variants, products, redemptions, carts, users } = await collections();

  const existing = await orders.findOne({ userId: user._id, idempotencyKey: input.idempotencyKey });
  if (existing) return { order: existing, created: false };

  const cart = await findCart({ userId: user._id, guestKey: null });
  if (!cart || cart.items.length === 0) throw conflict("cart_empty", "Your cart is empty");

  const priced = await priceCart(cart, { deliveryMethod: input.deliveryMethod, userId: user._id });
  if (priced.dto.hasIssues) {
    throw conflict("cart_changed", "Some items in your cart changed. Please review your cart.", priced.dto);
  }
  if (cart.promoCode && !priced.dto.promo?.valid) {
    throw conflict("promo_invalid", priced.dto.promo?.message ?? "Promo code is no longer valid", priced.dto);
  }

  const now = new Date();
  const { totals } = priced.dto;
  const order: OrderDoc = {
    _id: new ObjectId(),
    orderNumber: generateOrderNumber(),
    userId: user._id,
    idempotencyKey: input.idempotencyKey,
    items: priced.lines.map((l) => ({
      productId: l.productDoc!._id,
      variantId: l.variantDoc!._id,
      slug: l.slug,
      name: l.name,
      image: l.image,
      sku: l.sku,
      color: l.color,
      size: l.size,
      unitPrice: l.unitPrice,
      compareAtPrice: l.compareAtPrice,
      quantity: l.quantity,
      lineTotal: l.lineTotal,
    })),
    shippingAddress: input.shippingAddress,
    contact: { name: input.shippingAddress.fullName, email: user.email, phone: input.shippingAddress.phone },
    deliveryMethod: input.deliveryMethod,
    subtotal: totals.subtotal,
    discount: totals.discount,
    deliveryFee: totals.deliveryFee,
    total: totals.total,
    currency: CURRENCY,
    promo:
      priced.promotion && priced.dto.promo?.valid
        ? { code: priced.promotion.code, promotionId: priced.promotion._id, discount: totals.discount }
        : null,
    paymentMethod: input.paymentMethod,
    paymentStatus: "pending",
    paymentRef: null,
    status: "pending",
    statusHistory: [{ status: "pending", at: now, by: user._id }],
    note: input.note || null,
    createdAt: now,
    updatedAt: now,
  };

  const client = await mongoClient();
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      for (const item of order.items) {
        const res = await variants.updateOne(
          { _id: item.variantId, isActive: true, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity }, $set: { updatedAt: now } },
          { session },
        );
        if (res.modifiedCount !== 1) {
          throw new CheckoutAbort(conflict("out_of_stock", `"${item.name}" just sold out. Please review your cart.`));
        }
        await products.updateOne({ _id: item.productId }, { $inc: { popularity: item.quantity } }, { session });
      }

      if (order.promo && priced.promotion) {
        await reservePromotion(priced.promotion._id, user._id, priced.promotion.perCustomerLimit, session);
        await redemptions.insertOne(
          {
            _id: new ObjectId(),
            promotionId: order.promo.promotionId,
            userId: user._id,
            orderId: order._id,
            discount: order.discount,
            createdAt: now,
          },
          { session },
        );
      }

      await orders.insertOne(order, { session });
      // Guarded close: two different checkout attempts can't both consume one cart.
      const closed = await carts.updateOne(
        { _id: cart._id, status: "active" },
        { $set: { status: "checked_out", updatedAt: now } },
        { session },
      );
      if (closed.modifiedCount !== 1) {
        throw new CheckoutAbort(conflict("cart_changed", "Your cart was already checked out."));
      }

      if (input.saveAddress && !user.addresses.some((a) => a.line1 === input.shippingAddress.line1)) {
        await users.updateOne(
          { _id: user._id },
          {
            $push: {
              addresses: {
                ...input.shippingAddress,
                id: new ObjectId().toHexString(),
                isDefault: user.addresses.length === 0,
              },
            },
          },
          { session },
        );
      }
    });
  } catch (err) {
    if (err instanceof CheckoutAbort) throw err.apiError;
    // A concurrent retry with the same idempotency key won the race.
    if (err instanceof MongoServerError && err.code === 11000) {
      const winner = await orders.findOne({ userId: user._id, idempotencyKey: input.idempotencyKey });
      if (winner) return { order: winner, created: false };
    }
    throw err;
  } finally {
    await session.endSession();
  }

  await refreshCatalogAfterStockChange(order.items.map((i) => ({ productId: i.productId, slug: i.slug })));
  return { order, created: true };
}

async function reservePromotion(
  promotionId: ObjectId,
  userId: ObjectId,
  perCustomerLimit: number | null,
  session: ClientSession,
) {
  const { promotions, redemptions } = await collections();
  if (perCustomerLimit !== null) {
    const used = await redemptions.countDocuments({ promotionId, userId }, { session });
    if (used >= perCustomerLimit) {
      throw new CheckoutAbort(conflict("promo_invalid", "You've already used this promo code."));
    }
  }
  const now = new Date();
  // Conditional increment enforces the global limit atomically.
  const res = await promotions.updateOne(
    {
      _id: promotionId,
      isActive: true,
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
        { $or: [{ usageLimit: null }, { $expr: { $lt: ["$redemptionCount", "$usageLimit"] } }] },
      ],
    },
    { $inc: { redemptionCount: 1 } },
    { session },
  );
  if (res.modifiedCount !== 1) {
    throw new CheckoutAbort(conflict("promo_invalid", "This promo code is no longer available."));
  }
}

export async function refreshCatalogAfterStockChange(items: { productId: ObjectId; slug: string }[]) {
  const unique = new Map(items.map((i) => [i.productId.toHexString(), i]));
  await Promise.all([...unique.values()].map((i) => syncProductAggregates(i.productId)));
  for (const i of unique.values()) revalidateTag(productTag(i.slug), "max");
  revalidateTag(CATALOG_TAG, "max");
}

const FINAL_STATUSES: OrderStatus[] = ["delivered", "cancelled"];

/**
 * Staff status changes. In ONE transaction: cancelling restocks inventory, and
 * a payment change (COD collected, refund) writes the matching ledger row.
 * The update is conditional on the statuses we validated against, so two
 * staff acting at once can't double-record a payment or refund.
 */
export async function updateOrderStatus(
  orderId: ObjectId,
  update: { status?: OrderStatus; paymentStatus?: OrderDoc["paymentStatus"]; note?: string; reference?: string },
  actorId: ObjectId,
): Promise<OrderDoc> {
  const { orders, variants } = await collections();
  const order = await orders.findOne({ _id: orderId });
  if (!order) throw new ApiError(404, "not_found", "Order not found");

  if (update.status && update.status !== order.status && FINAL_STATUSES.includes(order.status)) {
    throw conflict("invalid_transition", `A ${order.status} order can't be changed`);
  }
  if (update.paymentStatus) assertPaymentTransition(order.paymentStatus, update.paymentStatus);

  const now = new Date();
  const client = await mongoClient();
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      if (update.status === "cancelled" && order.status !== "cancelled") {
        for (const item of order.items) {
          await variants.updateOne({ _id: item.variantId }, { $inc: { stock: item.quantity } }, { session });
        }
      }
      const res = await orders.updateOne(
        { _id: orderId, status: order.status, paymentStatus: order.paymentStatus },
        {
          $set: {
            ...(update.status && { status: update.status }),
            ...(update.paymentStatus && { paymentStatus: update.paymentStatus }),
            ...(update.reference && { paymentRef: update.reference }),
            updatedAt: now,
          },
          ...(update.status && update.status !== order.status
            ? { $push: { statusHistory: { status: update.status, at: now, by: actorId, note: update.note } } }
            : {}),
        },
        { session },
      );
      if (res.matchedCount !== 1) {
        throw conflict("order_changed", "This order was just updated by someone else. Refresh and try again.");
      }
      if (update.paymentStatus) {
        await recordPaymentChange(order, update.paymentStatus, {
          actorId,
          reference: update.reference ?? null,
          note: update.note ?? null,
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }

  if (update.status === "cancelled" && order.status !== "cancelled") {
    await refreshCatalogAfterStockChange(order.items);
  }
  return (await orders.findOne({ _id: orderId }))!;
}
