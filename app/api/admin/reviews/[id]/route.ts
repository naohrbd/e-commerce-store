import { ObjectId } from "mongodb";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { getAdminReview, setReviewStatus } from "@/lib/server/repos/reviews";
import { objectId, reviewModerationSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/reviews/[id]">;

/** PATCH /api/admin/reviews/:id {status} — hide or republish a review. */
export const PATCH = handler<Ctx>(async (req, ctx) => {
  const { user } = await requirePermission(req, "reviews:moderate");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  const { status } = await parseJson(req, reviewModerationSchema);
  await setReviewStatus(user, id, status);
  return json(await getAdminReview(id));
});
