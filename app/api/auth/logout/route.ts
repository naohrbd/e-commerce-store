import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertAjaxHeader, handler, json } from "@/lib/server/http";
import { getOptionalAuth } from "@/lib/server/auth";
import { revokeAllSessions, revokeSessionByToken } from "@/lib/server/session";
import { clearCartCookie, clearSessionCookies, readRefreshCookie } from "@/lib/server/cookies";

const bodySchema = z.object({ allDevices: z.boolean().default(false) });

/**
 * POST /api/auth/logout — revoke the refresh session server-side and clear
 * cookies. `allDevices` (requires a valid access token) signs out everywhere.
 * Always succeeds from the client's perspective so the UI can't get stuck.
 */
export const POST = handler(async (req: NextRequest) => {
  assertAjaxHeader(req);
  const raw = await req.json().catch(() => ({}));
  const { allDevices } = bodySchema.parse(raw ?? {});

  await revokeSessionByToken(readRefreshCookie(req), "logout");
  if (allDevices) {
    const auth = await getOptionalAuth(req).catch(() => null);
    if (auth) await revokeAllSessions(auth.userObjectId, "logout_all");
  }

  const res = json({ ok: true });
  clearSessionCookies(res);
  clearCartCookie(res);
  return res;
});
