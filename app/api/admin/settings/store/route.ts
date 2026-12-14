import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { getStoreProfile, saveStoreProfile } from "@/lib/server/repos/site-design";
import { storeProfileSchema } from "@/lib/validation";

/** GET /api/admin/settings/store — the store profile. */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "settings:manage");
  return json(await getStoreProfile());
});

/** PUT /api/admin/settings/store — replace the store profile (used site-wide and on invoices). */
export const PUT = handler(async (req: NextRequest) => {
  const { user } = await requirePermission(req, "settings:manage");
  const profile = await parseJson(req, storeProfileSchema);
  return json(await saveStoreProfile(profile, user._id));
});
