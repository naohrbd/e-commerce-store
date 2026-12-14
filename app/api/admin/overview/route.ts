import type { NextRequest } from "next/server";
import { handler, json } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { adminOverview } from "@/lib/server/repos/overview";

/** GET /api/admin/overview — operational snapshot for any staff role. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "admin:access");
  return json(await adminOverview());
});
