import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, notFound } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { buildInvoice, invoiceResponse } from "@/lib/server/invoice";
import { objectId } from "@/lib/validation";

/** GET /api/admin/orders/:id/invoice — printable invoice (HTML). */
export const GET = handler<RouteContext<"/api/admin/orders/[id]/invoice">>(async (req: NextRequest, ctx) => {
  await requirePermission(req, "orders:read");
  const id = objectId.parse((await ctx.params).id);
  const { orders } = await collections();
  const order = await orders.findOne({ _id: new ObjectId(id) });
  if (!order) throw notFound("Order not found");
  return invoiceResponse(await buildInvoice(order));
});
