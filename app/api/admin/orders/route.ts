import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toAdminOrder } from "@/lib/server/serialize";
import { adminOrderQuerySchema } from "@/lib/validation";
import { adminOrderFilter } from "@/lib/server/repos/admin-orders";

/** GET /api/admin/orders — filter by status, date range and order number / name / email / phone. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "orders:read");
  const { status, q, from, to, cursor, limit } = parseQuery(req, adminOrderQuerySchema);
  const { orders } = await collections();

  const filter = adminOrderFilter({ status, q, from, to });
  if (cursor && ObjectId.isValid(cursor)) filter._id = { $lt: new ObjectId(cursor) };

  const docs = await orders.find(filter).sort({ _id: -1 }).limit(limit + 1).toArray();
  const page = docs.slice(0, limit);
  return json({
    items: page.map(toAdminOrder),
    nextCursor: docs.length > limit ? page.at(-1)!._id.toHexString() : null,
  });
});
