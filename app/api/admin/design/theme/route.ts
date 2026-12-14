import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { getThemeId, saveThemeId } from "@/lib/server/repos/site-design";
import { themeUpdateSchema } from "@/lib/validation";

/** GET /api/admin/design/theme — the active site theme. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "design:manage");
  return json({ themeId: await getThemeId() });
});

/** PUT /api/admin/design/theme — switch the whole site (storefront + admin) to another theme. */
export const PUT = handler(async (req: NextRequest) => {
  const { user } = await requirePermission(req, "design:manage");
  const { themeId } = await parseJson(req, themeUpdateSchema);
  return json({ themeId: await saveThemeId(themeId, user._id) });
});
