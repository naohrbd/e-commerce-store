import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { adminOrderFilter, getAdminOrderSummary } from "@/lib/server/repos/admin-orders";
import { adminOrderQuerySchema } from "@/lib/validation";

/** GET /api/admin/orders/summary — per-status counts and work queues for the list's search/date filter. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "orders:read");
  const { q, from, to } = parseQuery(req, adminOrderQuerySchema);
  return json(await getAdminOrderSummary(adminOrderFilter({ q, from, to })));
});
