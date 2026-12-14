import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { deleteProduct, getAdminProduct, updateProduct } from "@/lib/server/repos/admin-products";
import { toProductDetail } from "@/lib/server/serialize";
import { objectId, productPatchSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/products/[id]">;
const idFrom = async (ctx: Ctx) => new ObjectId(objectId.parse((await ctx.params).id));

/** GET /api/admin/products/:id — includes inactive variants. */
export const GET = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "catalog:manage");
  const { product, variants } = await getAdminProduct(await idFrom(ctx));
  return json(toProductDetail(product, variants));
});

/** PATCH /api/admin/products/:id — partial update (publish/unpublish, edits, variants). */
export const PATCH = handler<Ctx>(async (req: NextRequest, ctx) => {
  await requirePermission(req, "catalog:manage");
  const id = await idFrom(ctx);
  await updateProduct(id, await parseJson(req, productPatchSchema));
  const { product, variants } = await getAdminProduct(id);
  return json(toProductDetail(product, variants));
});

/** DELETE /api/admin/products/:id */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "catalog:manage");
  await deleteProduct(await idFrom(ctx));
  return json({ ok: true });
});
