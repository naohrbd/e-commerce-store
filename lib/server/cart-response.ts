import "server-only";
import type { NextRequest } from "next/server";
import { json } from "@/lib/server/http";
import { setCartCookie } from "@/lib/server/cookies";
import { priceCart } from "@/lib/server/pricing";
import { GUEST_CART_TTL_MS, type CartOwner } from "@/lib/server/repos/carts";
import { FREE_SHIPPING_THRESHOLD, type DeliveryMethod } from "@/lib/shop-config";
import { cartQuerySchema } from "@/lib/validation";
import type { CartDoc } from "@/lib/server/db-types";
import type { Cart } from "@/types";

export function deliveryFrom(req: NextRequest): DeliveryMethod {
  return cartQuerySchema.parse({ delivery: req.nextUrl.searchParams.get("delivery") ?? undefined }).delivery;
}

export const EMPTY_CART = (delivery: DeliveryMethod): Cart => ({
  id: "",
  lines: [],
  promo: null,
  hasIssues: false,
  totals: {
    itemCount: 0,
    subtotal: 0,
    discount: 0,
    deliveryFee: 0,
    total: 0,
    deliveryMethod: delivery,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  },
});

/** Prices the cart and, for brand-new guest carts, sets the opaque cookie. */
export async function cartResponse(
  req: NextRequest,
  cart: CartDoc | null,
  owner: CartOwner,
  newGuestKey: string | null = null,
) {
  const delivery = deliveryFrom(req);
  const dto = cart ? (await priceCart(cart, { deliveryMethod: delivery, userId: owner.userId })).dto : EMPTY_CART(delivery);
  const res = json(dto);
  if (newGuestKey) setCartCookie(res, newGuestKey, new Date(Date.now() + GUEST_CART_TTL_MS));
  return res;
}
