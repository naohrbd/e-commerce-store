import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { setVariantsActive } from "@/lib/server/repos/admin-products";
import { objectId, variantStatusSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/products/[id]/variants/status">;

/**
 * PATCH /api/admin/products/:id/variants/status {color?, isActive}
 * Turn one colour's variants (or all when color is omitted) on/off.
 * 409 last_variants if it would leave a published product unsellable.
 */
export const PATCH = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "catalog:manage");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  const { color, isActive } = await parseJson(req, variantStatusSchema);
  await setVariantsActive(id, color, isActive);
  return json({ ok: true });
});
