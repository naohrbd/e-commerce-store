import type { NextRequest } from "next/server";
import { handler, json, parseJson, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { createProduct, getAdminProduct, listAdminProducts } from "@/lib/server/repos/admin-products";
import { toProductDetail } from "@/lib/server/serialize";
import { adminProductListQuerySchema, productInputSchema } from "@/lib/validation";

/** GET /api/admin/products — product manager list (filters, sort, pages, colour summary). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "catalog:manage");
  return json(await listAdminProducts(parseQuery(req, adminProductListQuerySchema)));
});

/** POST /api/admin/products — create a product with its variants. */
export const POST = handler(async (req: NextRequest) => {
  await requirePermission(req, "catalog:manage");
  const input = await parseJson(req, productInputSchema);
  const id = await createProduct(input);
  const { product, variants } = await getAdminProduct(id);
  return json(toProductDetail(product, variants), { status: 201 });
});
