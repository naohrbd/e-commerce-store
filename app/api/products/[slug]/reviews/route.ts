import type { NextRequest } from "next/server";
import { clientIp, handler, json, parseJson, parseQuery } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { listProductReviews, upsertOwnReview } from "@/lib/server/repos/reviews";
import { reviewInputSchema, reviewListQuerySchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/products/[slug]/reviews">;

/** GET /api/products/:slug/reviews — published reviews + rating summary (public). */
export const GET = handler<Ctx>(async (req: NextRequest, ctx) => {
  const { slug } = await ctx.params;
  return json(await listProductReviews(slug, parseQuery(req, reviewListQuerySchema)));
});

/**
 * POST /api/products/:slug/reviews — create or update the caller's review.
 * Requires a delivered order containing the product.
 */
export const POST = handler<Ctx>(async (req: NextRequest, ctx) => {
  const { user } = await requireUser(req);
  rateLimit(`review:${user._id.toHexString()}:${clientIp(req)}`, 10, 60_000);
  const { slug } = await ctx.params;
  return json(await upsertOwnReview(user, slug, await parseJson(req, reviewInputSchema)));
});
