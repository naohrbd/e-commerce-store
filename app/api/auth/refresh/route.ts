import type { NextRequest } from "next/server";
import { assertAjaxHeader, clientIp, errorResponse, handler, json, unauthorized } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { rotateSession } from "@/lib/server/session";
import { clearSessionCookies, readRefreshCookie, setSessionCookies } from "@/lib/server/cookies";
import { toSessionUser } from "@/lib/server/serialize";
import type { AuthResponse } from "@/types";

/**
 * POST /api/auth/refresh — rotate the refresh cookie and mint a new access
 * token. Called on app boot (silent re-login), shortly before expiry, and
 * after any 401 from the API.
 */
export const POST = handler(async (req: NextRequest) => {
  assertAjaxHeader(req);
  rateLimit(`refresh:${clientIp(req)}`, 60, 60_000);

  const result = await rotateSession(readRefreshCookie(req));
  if (!result.ok) {
    const res = errorResponse(
      unauthorized(
        result.reason === "reuse_detected" ? "session_compromised" : "session_expired",
        result.reason === "reuse_detected"
          ? "For your security you've been signed out. Please sign in again."
          : "Your session has ended. Please sign in again.",
      ),
    );
    clearSessionCookies(res);
    return res;
  }

  const { session } = result;
  const body: AuthResponse = {
    accessToken: session.accessToken,
    expiresAt: session.accessTokenExpiresAt,
    user: toSessionUser(session.user),
  };
  const res = json(body);
  // In the grace window no new refresh token is issued — the browser already
  // holds the newer cookie from the request that won the rotation.
  if (session.refreshToken) setSessionCookies(res, session.refreshToken, session.refreshExpiresAt);
  return res;
});
