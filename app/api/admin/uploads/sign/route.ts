import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { rateLimit } from "@/lib/server/rate-limit";
import { signUpload } from "@/lib/server/cloudinary";

const bodySchema = z.object({ kind: z.enum(["products", "variants", "content"]).default("products") });

/**
 * POST /api/admin/uploads/sign — admin-only. Returns a short-lived signature
 * so the browser uploads straight to Cloudinary; the API secret never leaves
 * the server and image bytes never pass through it.
 */
export const POST = handler(async (req: NextRequest) => {
  const { kind } = await parseJson(req, bodySchema);
  // Home page images and the store logo ("content") are admin-only design/settings
  // assets, not catalogue images.
  const { user } = await requirePermission(req, ...(kind === "content" ? (["design:manage", "settings:manage"] as const) : (["catalog:manage"] as const)));
  rateLimit(`upload-sign:${user._id.toHexString()}`, 60, 60_000);
  return json(signUpload(kind));
});
