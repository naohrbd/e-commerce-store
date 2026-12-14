import type { NextRequest } from "next/server";
import { handler, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { exportCsv } from "@/lib/server/repos/finance";
import { financeExportSchema } from "@/lib/validation";

/** GET /api/admin/finance/export?kind=orders|transactions&from&to — CSV for accounting (finance:read). */
export const GET = handler(async (req: NextRequest) => {
  const { user } = await requirePermission(req, "finance:read");
  rateLimit(`export:${user._id.toHexString()}`, 10, 60_000);
  const { kind, from, to } = parseQuery(req, financeExportSchema);
  const body = await exportCsv(kind, from, to);
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${kind}-${from}-to-${to}.csv"`,
      "cache-control": "private, no-store, max-age=0",
    },
  });
});
