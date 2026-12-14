import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { updateUser } from "@/lib/server/repos/admin-users";
import { adminUserUpdateSchema, objectId } from "@/lib/validation";

/** PATCH /api/admin/users/:id — change role or disable/enable (users:manage). */
export const PATCH = handler<RouteContext<"/api/admin/users/[id]">>(async (req, ctx) => {
  const { user } = await requirePermission(req, "users:manage");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  return json(await updateUser(user, id, await parseJson(req, adminUserUpdateSchema)));
});
