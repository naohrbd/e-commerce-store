import type { NextRequest } from "next/server";
import { verifyGoogleIdToken } from "@/lib/server/firebase-admin";
import { assertAjaxHeader, clientIp, forbidden, handler, json, parseJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { createSession, revokeSessionByToken } from "@/lib/server/session";
import {
  clearCartCookie,
  readCartCookie,
  readRefreshCookie,
  setSessionCookies,
} from "@/lib/server/cookies";
import { upsertUserFromFirebase } from "@/lib/server/repos/users";
import { mergeGuestCart } from "@/lib/server/repos/carts";
import { toSessionUser } from "@/lib/server/serialize";
import { sessionLoginSchema } from "@/lib/validation";
import type { AuthResponse } from "@/types";

/**
 * POST /api/auth/session — exchange a fresh Firebase (Google) ID token for
 * our own session: short-lived access token (JSON body, kept in memory by the
 * client) + rotating refresh token (HttpOnly cookie).
 */
export const POST = handler(async (req: NextRequest) => {
  assertAjaxHeader(req);
  const ip = clientIp(req);
  rateLimit(`login:${ip}`, 10, 60_000);

  const { idToken } = await parseJson(req, sessionLoginSchema);
  const decoded = await verifyGoogleIdToken(idToken);
  const user = await upsertUserFromFirebase(decoded);
  if (user.disabled) throw forbidden("This account has been disabled");

  // Prevent session fixation: retire any session this browser already had.
  await revokeSessionByToken(readRefreshCookie(req), "replaced_by_login");

  const session = await createSession(user, { userAgent: req.headers.get("user-agent"), ip });

  // Fold the guest cart into the user's cart, then drop the guest cookie.
  const guestKey = readCartCookie(req);
  if (guestKey) await mergeGuestCart(guestKey, user._id);

  const body: AuthResponse = {
    accessToken: session.accessToken,
    expiresAt: session.accessTokenExpiresAt,
    user: toSessionUser(user),
  };
  const res = json(body);
  setSessionCookies(res, session.refreshToken!, session.refreshExpiresAt);
  if (guestKey) clearCartCookie(res);
  return res;
});
