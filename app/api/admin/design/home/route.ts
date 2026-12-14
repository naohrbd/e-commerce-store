import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { getHomeLayout, saveHomeLayout } from "@/lib/server/repos/site-design";
import { homeLayoutSchema } from "@/lib/validation";

/** GET /api/admin/design/home — the home page sections, in order, with their content. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "design:manage");
  return json(await getHomeLayout());
});

/** PUT /api/admin/design/home — replace the whole layout (order, visibility and content). */
export const PUT = handler(async (req: NextRequest) => {
  const { user } = await requirePermission(req, "design:manage");
  const layout = await parseJson(req, homeLayoutSchema);
  return json(await saveHomeLayout(layout, user._id));
});
