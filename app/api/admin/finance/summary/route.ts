import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { financeSummary } from "@/lib/server/repos/finance";
import { financeRangeSchema } from "@/lib/validation";

/** GET /api/admin/finance/summary?from=YYYY-MM-DD&to=YYYY-MM-DD (finance:read). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "finance:read");
  const { from, to } = parseQuery(req, financeRangeSchema);
  return json(await financeSummary(from, to));
});
