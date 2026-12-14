import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { deleteAttribute, updateAttribute } from "@/lib/server/repos/attributes";
import { attributePatchSchema, objectId } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/attributes/[id]">;
const idFrom = async (ctx: Ctx) => new ObjectId(objectId.parse((await ctx.params).id));

/** PATCH /api/admin/attributes/:id — renames cascade to products and variants. */
export const PATCH = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "catalog:manage");
  const id = await idFrom(ctx);
  return json(await updateAttribute(id, await parseJson(req, attributePatchSchema)));
});

/** DELETE /api/admin/attributes/:id — refused (409) while still in use. */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "catalog:manage");
  await deleteAttribute(await idFrom(ctx));
  return json({ ok: true });
});
