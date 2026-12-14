import type { NextRequest } from "next/server";
import { handler, json } from "@/lib/server/http";
import { getOptionalAuth, requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { deleteOwnReview, getEligibility } from "@/lib/server/repos/reviews";

type Ctx = RouteContext<"/api/products/[slug]/reviews/mine">;

/** GET — can the caller review this product, and their existing review if any. */
export const GET = handler<Ctx>(async (req: NextRequest, ctx) => {
  const { slug } = await ctx.params;
  const auth = await getOptionalAuth(req);
  const user = auth ? await (await collections()).users.findOne({ _id: auth.userObjectId, disabled: false }) : null;
  return json(await getEligibility(user, slug));
});

/** DELETE — remove the caller's own review. */
export const DELETE = handler<Ctx>(async (req: NextRequest, ctx) => {
  const { user } = await requireUser(req);
  const { slug } = await ctx.params;
  await deleteOwnReview(user, slug);
  return json({ ok: true });
});
