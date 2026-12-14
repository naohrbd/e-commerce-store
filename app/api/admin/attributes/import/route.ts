import type { NextRequest } from "next/server";
import { handler, json } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { importFromCatalog } from "@/lib/server/repos/attributes";

/** POST /api/admin/attributes/import — add any values used by products but missing here. */
export const POST = handler(async (req: NextRequest) => {
  await requirePermission(req, "catalog:manage");
  return json(await importFromCatalog());
});
