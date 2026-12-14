import "server-only";
import { ObjectId } from "mongodb";
import type { NextRequest } from "next/server";
import { collections } from "@/lib/server/mongodb";
import { getOptionalAuth } from "@/lib/server/auth";
import { readCartCookie } from "@/lib/server/cookies";
import { conflict, notFound } from "@/lib/server/http";
import { generateOpaqueId, hashSecret } from "@/lib/server/tokens";
import { MAX_CART_LINES, MAX_QTY_PER_LINE } from "@/lib/shop-config";
import type { CartDoc } from "@/lib/server/db-types";

export const GUEST_CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Who owns the cart for this request?
 *  - signed in (valid bearer token) → the user's cart
 *  - guest → the cart referenced by the opaque HttpOnly cookie
 * The cookie value is hashed before lookup, so the DB never holds usable ids.
 */
export interface CartOwner {
  userId: ObjectId | null;
  guestKey: string | null;
}

export async function resolveCartOwner(req: NextRequest): Promise<CartOwner> {
  const auth = await getOptionalAuth(req);
  if (auth) return { userId: auth.userObjectId, guestKey: null };
  return { userId: null, guestKey: readCartCookie(req) };
}

export async function findCart(owner: CartOwner): Promise<CartDoc | null> {
  const { carts } = await collections();
  if (owner.userId) return carts.findOne({ userId: owner.userId, status: "active" });
  if (owner.guestKey) {
    return carts.findOne({ guestKeyHash: hashSecret(owner.guestKey), status: "active" });
  }
  return null;
}

/** Returns the cart, creating it if needed. `newGuestKey` must be set as a cookie. */
export async function getOrCreateCart(
  owner: CartOwner,
): Promise<{ cart: CartDoc; newGuestKey: string | null }> {
  const existing = await findCart(owner);
  if (existing) return { cart: existing, newGuestKey: null };

  const { carts } = await collections();
  const now = new Date();

  if (owner.userId) {
    // Upsert so concurrent first-adds can't create two active carts.
    const cart = await carts.findOneAndUpdate(
      { userId: owner.userId, status: "active" },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          guestKeyHash: null,
          items: [],
          promoCode: null,
          createdAt: now,
          updatedAt: now,
          expiresAt: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    return { cart: cart!, newGuestKey: null };
  }

  const guestKey = generateOpaqueId();
  const cart: CartDoc = {
    _id: new ObjectId(),
    guestKeyHash: hashSecret(guestKey),
    userId: null,
    items: [],
    promoCode: null,
    status: "active",
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(now.getTime() + GUEST_CART_TTL_MS),
  };
  await carts.insertOne(cart);
  return { cart, newGuestKey: guestKey };
}

async function saveItems(cart: CartDoc, items: CartDoc["items"], promoCode = cart.promoCode) {
  const { carts } = await collections();
  const now = new Date();
  const updated = await carts.findOneAndUpdate(
    { _id: cart._id, status: "active" },
    {
      $set: {
        items,
        promoCode,
        updatedAt: now,
        ...(cart.userId ? {} : { expiresAt: new Date(now.getTime() + GUEST_CART_TTL_MS) }),
      },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw conflict("cart_closed", "This cart is no longer active");
  return updated;
}

/** Validates the variant server-side; the client's view of stock is never trusted. */
async function assertPurchasable(variantId: ObjectId, quantity: number) {
  const { variants, products } = await collections();
  const variant = await variants.findOne({ _id: variantId, isActive: true });
  if (!variant) throw notFound("This product option is no longer available");
  const product = await products.findOne({ _id: variant.productId, isActive: true }, { projection: { _id: 1 } });
  if (!product) throw notFound("This product is no longer available");
  if (variant.stock <= 0) throw conflict("out_of_stock", "This option is out of stock");
  if (quantity > variant.stock) {
    throw conflict("insufficient_stock", `Only ${variant.stock} left in stock`, { available: variant.stock });
  }
  return variant;
}

export async function addItem(cart: CartDoc, variantId: ObjectId, quantity: number) {
  const existing = cart.items.find((i) => i.variantId.equals(variantId));
  const nextQty = (existing?.quantity ?? 0) + quantity;
  if (nextQty > MAX_QTY_PER_LINE) {
    throw conflict("quantity_limit", `You can buy at most ${MAX_QTY_PER_LINE} of an item`);
  }
  if (!existing && cart.items.length >= MAX_CART_LINES) {
    throw conflict("cart_full", "Your cart is full");
  }
  await assertPurchasable(variantId, nextQty);

  const items = existing
    ? cart.items.map((i) => (i.variantId.equals(variantId) ? { ...i, quantity: nextQty } : i))
    : [...cart.items, { variantId, quantity, addedAt: new Date() }];
  return saveItems(cart, items);
}

export async function setItemQuantity(cart: CartDoc, variantId: ObjectId, quantity: number) {
  if (!cart.items.some((i) => i.variantId.equals(variantId))) throw notFound("Item not in cart");
  if (quantity === 0) return removeItem(cart, variantId);
  await assertPurchasable(variantId, quantity);
  return saveItems(
    cart,
    cart.items.map((i) => (i.variantId.equals(variantId) ? { ...i, quantity } : i)),
  );
}

export async function removeItem(cart: CartDoc, variantId: ObjectId) {
  return saveItems(
    cart,
    cart.items.filter((i) => !i.variantId.equals(variantId)),
  );
}

export async function setPromoCode(cart: CartDoc, code: string | null) {
  return saveItems(cart, cart.items, code);
}

/**
 * Merge rule for duplicates: quantities are SUMMED, then capped at both the
 * per-line maximum and the variant's current stock. The user's existing promo
 * code wins over the guest cart's. The guest cart is then retired.
 */
export async function mergeGuestCart(guestKey: string, userId: ObjectId) {
  const { carts, variants } = await collections();
  const guest = await carts.findOne({ guestKeyHash: hashSecret(guestKey), status: "active" });
  if (!guest || guest.items.length === 0) {
    if (guest) await carts.updateOne({ _id: guest._id }, { $set: { status: "merged", guestKeyHash: null } });
    return;
  }

  const { cart: userCart } = await getOrCreateCart({ userId, guestKey: null });
  const merged = new Map(userCart.items.map((i) => [i.variantId.toHexString(), { ...i }]));
  for (const item of guest.items) {
    const key = item.variantId.toHexString();
    const current = merged.get(key);
    merged.set(key, current ? { ...current, quantity: current.quantity + item.quantity } : { ...item });
  }

  const stock = new Map(
    (await variants.find({ _id: { $in: [...merged.values()].map((i) => i.variantId) } }).toArray()).map((v) => [
      v._id.toHexString(),
      v.isActive ? v.stock : 0,
    ]),
  );
  const items = [...merged.values()]
    .map((i) => ({
      ...i,
      quantity: Math.min(i.quantity, MAX_QTY_PER_LINE, stock.get(i.variantId.toHexString()) ?? 0),
    }))
    .filter((i) => i.quantity > 0)
    .slice(0, MAX_CART_LINES);

  await saveItems(userCart, items, userCart.promoCode ?? guest.promoCode);
  await carts.updateOne({ _id: guest._id }, { $set: { status: "merged", guestKeyHash: null, updatedAt: new Date() } });
}
