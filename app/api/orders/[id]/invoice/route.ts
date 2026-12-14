import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, notFound } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { buildInvoice, invoiceResponse } from "@/lib/server/invoice";
import { objectId } from "@/lib/validation";

/** GET /api/orders/:id/invoice — printable invoice (HTML) for the caller's own order. */
export const GET = handler<RouteContext<"/api/orders/[id]/invoice">>(async (req: NextRequest, ctx) => {
  const { auth } = await requireUser(req);
  const id = objectId.parse((await ctx.params).id);
  const { orders } = await collections();
  // Scoped by owner: another user's order id is a 404 (no existence oracle).
  const order = await orders.findOne({ _id: new ObjectId(id), userId: auth.userObjectId });
  if (!order) throw notFound("Order not found");
  return invoiceResponse(await buildInvoice(order));
});
