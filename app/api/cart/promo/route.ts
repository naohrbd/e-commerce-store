import type { NextRequest } from "next/server";
import { clientIp, conflict, handler, notFound, parseJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { findCart, resolveCartOwner, setPromoCode } from "@/lib/server/repos/carts";
import { cartResponse, deliveryFrom } from "@/lib/server/cart-response";
import { priceCart } from "@/lib/server/pricing";
import { promoCodeSchema } from "@/lib/validation";

/**
 * POST /api/cart/promo — validate and attach a promo code. The discount is
 * computed by the server on every cart read; the client never supplies it.
 * Rate limited to stop promo-code enumeration.
 */
export const POST = handler(async (req: NextRequest) => {
  rateLimit(`promo:${clientIp(req)}`, 10, 60_000);
  const { code } = await parseJson(req, promoCodeSchema);
  const owner = await resolveCartOwner(req);
  const cart = await findCart(owner);
  if (!cart || cart.items.length === 0) throw notFound("Add items to your cart first");

  const candidate = { ...cart, promoCode: code };
  const { dto } = await priceCart(candidate, { deliveryMethod: deliveryFrom(req), userId: owner.userId });
  if (!dto.promo?.valid) throw conflict("promo_invalid", dto.promo?.message ?? "Invalid promo code");

  return cartResponse(req, await setPromoCode(cart, code), owner);
});

/** DELETE /api/cart/promo */
export const DELETE = handler(async (req: NextRequest) => {
  const owner = await resolveCartOwner(req);
  const cart = await findCart(owner);
  if (!cart) throw notFound("Cart not found");
  return cartResponse(req, await setPromoCode(cart, null), owner);
});
