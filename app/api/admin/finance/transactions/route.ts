import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { listLedger } from "@/lib/server/repos/finance";
import { ledgerQuerySchema } from "@/lib/validation";

/** GET /api/admin/finance/transactions — the payments/refunds ledger (finance:read). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "finance:read");
  return json(await listLedger(parseQuery(req, ledgerQuerySchema)));
});
