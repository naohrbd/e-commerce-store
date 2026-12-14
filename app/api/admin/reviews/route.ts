import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { listAdminReviews } from "@/lib/server/repos/reviews";
import { adminReviewQuerySchema } from "@/lib/validation";

/** GET /api/admin/reviews — all reviews incl. hidden (reviews:moderate). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "reviews:moderate");
  return json(await listAdminReviews(parseQuery(req, adminReviewQuerySchema)));
});
