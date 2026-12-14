import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, notFound, parseJson } from "@/lib/server/http";
import { findCart, removeItem, resolveCartOwner, setItemQuantity } from "@/lib/server/repos/carts";
import { cartResponse } from "@/lib/server/cart-response";
import { objectId, updateCartItemSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/cart/items/[variantId]">;

async function load(req: NextRequest, ctx: Ctx) {
  const variantId = new ObjectId(objectId.parse((await ctx.params).variantId));
  const owner = await resolveCartOwner(req);
  const cart = await findCart(owner);
  if (!cart) throw notFound("Cart not found");
  return { variantId, owner, cart };
}

/** PATCH /api/cart/items/:variantId — set quantity (0 removes). */
export const PATCH = handler<Ctx>(async (req, ctx) => {
  const { quantity } = await parseJson(req, updateCartItemSchema);
  const { variantId, owner, cart } = await load(req, ctx);
  return cartResponse(req, await setItemQuantity(cart, variantId, quantity), owner);
});

/** DELETE /api/cart/items/:variantId */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  const { variantId, owner, cart } = await load(req, ctx);
  return cartResponse(req, await removeItem(cart, variantId), owner);
});
