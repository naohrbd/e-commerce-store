import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { deleteReply, getAdminReview, setReply } from "@/lib/server/repos/reviews";
import { objectId, reviewReplySchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/reviews/[id]/reply">;

/** PUT /api/admin/reviews/:id/reply {body} — create or edit the public staff reply. */
export const PUT = handler<Ctx>(async (req, ctx) => {
  const { user } = await requirePermission(req, "reviews:moderate");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  const { body } = await parseJson(req, reviewReplySchema);
  await setReply(user, id, body);
  return json(await getAdminReview(id));
});

/** DELETE /api/admin/reviews/:id/reply */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "reviews:moderate");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  await deleteReply(id);
  return json(await getAdminReview(id));
});
