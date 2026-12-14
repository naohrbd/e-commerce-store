import type { NextRequest } from "next/server";
import { handler } from "@/lib/server/http";
import { findCart, resolveCartOwner } from "@/lib/server/repos/carts";
import { cartResponse } from "@/lib/server/cart-response";

/** GET /api/cart — the caller's cart (user or guest), priced server-side. */
export const GET = handler(async (req: NextRequest) => {
  const owner = await resolveCartOwner(req);
  return cartResponse(req, await findCart(owner), owner);
});
