import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { analyticsSummary } from "@/lib/server/repos/analytics";
import { analyticsRangeSchema } from "@/lib/validation";

/** GET /api/admin/analytics/summary?from&to — visitor analytics (admins only: analytics:read). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "analytics:read");
  const { from, to } = parseQuery(req, analyticsRangeSchema);
  return json(await analyticsSummary(from, to));
});
