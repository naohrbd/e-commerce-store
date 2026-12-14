import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { placeOrder } from "@/lib/server/repos/orders";
import { toOrder } from "@/lib/server/serialize";
import { checkoutSchema } from "@/lib/validation";

/**
 * POST /api/checkout — create an order from the user's cart. The request only
 * carries the address, delivery/payment choice and an idempotency key; every
 * amount is recomputed on the server.
 */
export const POST = handler(async (req: NextRequest) => {
  const { user } = await requireUser(req);
  rateLimit(`checkout:${user._id.toHexString()}`, 10, 60_000);
  const input = await parseJson(req, checkoutSchema);
  const { order, created } = await placeOrder(user, input);
  return json(toOrder(order), { status: created ? 201 : 200 });
});
