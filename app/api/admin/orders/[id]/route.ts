import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, json, notFound, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { updateOrderStatus } from "@/lib/server/repos/orders";
import { toAdminOrder } from "@/lib/server/serialize";
import { objectId, orderStatusUpdateSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/orders/[id]">;

export const GET = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "orders:read");
  const id = objectId.parse((await ctx.params).id);
  const { orders } = await collections();
  const order = await orders.findOne({ _id: new ObjectId(id) });
  if (!order) throw notFound("Order not found");
  return json(toAdminOrder(order));
});

/** PATCH /api/admin/orders/:id — status and payment-status updates. */
export const PATCH = handler<Ctx>(async (req: NextRequest, ctx) => {
  const id = objectId.parse((await ctx.params).id);
  const update = await parseJson(req, orderStatusUpdateSchema);
  // Fulfilment and money are separate permissions: moderators can ship orders
  // but can't mark payments collected or issue refunds.
  const { user } = await requirePermission(
    req,
    "orders:fulfil",
    ...(update.paymentStatus ? (["orders:payments"] as const) : []),
  );
  const order = await updateOrderStatus(new ObjectId(id), update, user._id);
  return json(toAdminOrder(order));
});
