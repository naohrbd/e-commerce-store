import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { clientIp, handler, parseJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { addItem, getOrCreateCart, resolveCartOwner } from "@/lib/server/repos/carts";
import { cartResponse } from "@/lib/server/cart-response";
import { addCartItemSchema } from "@/lib/validation";

/** POST /api/cart/items — add a variant (stock & availability checked server-side). */
export const POST = handler(async (req: NextRequest) => {
  rateLimit(`cart:${clientIp(req)}`, 60, 60_000);
  const { variantId, quantity } = await parseJson(req, addCartItemSchema);
  const owner = await resolveCartOwner(req);
  const { cart, newGuestKey } = await getOrCreateCart(owner);
  const updated = await addItem(cart, new ObjectId(variantId), quantity);
  return cartResponse(req, updated, owner, newGuestKey);
});
