import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, json, notFound } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toOrder } from "@/lib/server/serialize";
import { objectId } from "@/lib/validation";

/**
 * GET /api/orders/:id — scoped to the caller. Querying by (id AND userId)
 * means another user's order id returns 404, not 403 (no existence oracle).
 */
export const GET = handler<RouteContext<"/api/orders/[id]">>(async (req: NextRequest, ctx) => {
  const { auth } = await requireUser(req); // also rejects disabled accounts immediately
  const id = objectId.parse((await ctx.params).id);
  const { orders } = await collections();
  const order = await orders.findOne({ _id: new ObjectId(id), userId: auth.userObjectId });
  if (!order) throw notFound("Order not found");
  return json(toOrder(order));
});
