import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { createAttribute, listAttributes } from "@/lib/server/repos/attributes";
import { attributeInputSchema } from "@/lib/validation";

/** GET /api/admin/attributes — every brand/category/subcategory/colour/size with usage counts. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "catalog:manage");
  return json(await listAttributes());
});

/** POST /api/admin/attributes */
export const POST = handler(async (req: NextRequest) => {
  await requirePermission(req, "catalog:manage");
  const input = await parseJson(req, attributeInputSchema);
  return json(await createAttribute(input), { status: 201 });
});
