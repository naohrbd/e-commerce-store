import "server-only";
import { ObjectId } from "mongodb";
import type { NextRequest } from "next/server";
import { collections } from "@/lib/server/mongodb";
import { forbidden, unauthorized } from "@/lib/server/http";
import { isSessionActive } from "@/lib/server/session";
import { verifyAccessToken, type AccessTokenClaims } from "@/lib/server/tokens";
import type { UserDoc } from "@/lib/server/db-types";
import { can, type Permission } from "@/lib/permissions";

export interface AuthContext extends AccessTokenClaims {
  userObjectId: ObjectId;
}

function bearerToken(req: NextRequest): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw unauthorized("invalid_token", "Malformed Authorization header");
  }
  return token;
}

/**
 * Returns the caller's identity, or null for guests.
 * A *present but invalid* token is an error (401), never a silent downgrade
 * to guest — otherwise an expired token would quietly show the guest cart.
 */
export async function getOptionalAuth(req: NextRequest): Promise<AuthContext | null> {
  const token = bearerToken(req);
  if (!token) return null;
  const claims = await verifyAccessToken(token);
  return { ...claims, userObjectId: new ObjectId(claims.userId) };
}

export async function requireAuth(req: NextRequest): Promise<AuthContext> {
  const auth = await getOptionalAuth(req);
  if (!auth) throw unauthorized();
  return auth;
}

/** Loads the full user record; rejects disabled accounts. */
export async function requireUser(req: NextRequest): Promise<{ auth: AuthContext; user: UserDoc }> {
  const auth = await requireAuth(req);
  const { users } = await collections();
  const user = await users.findOne({ _id: auth.userObjectId });
  if (!user || user.disabled) throw unauthorized("invalid_token", "Account unavailable");
  return { auth, user };
}

/**
 * Staff guard. The role claim in the JWT is NOT trusted on its own: we re-read
 * the role from the database and confirm the session hasn't been revoked, so a
 * role change, disabled account or revoked session takes effect immediately
 * rather than after the access token expires. See lib/permissions.ts.
 */
export async function requirePermission(req: NextRequest, ...permissions: Permission[]) {
  const { auth, user } = await requireUser(req);
  const missing = permissions.find((p) => !can(user.role, p));
  if (!can(user.role, "admin:access") || missing) {
    throw forbidden(missing ? `Your role doesn't allow this (${missing})` : undefined);
  }
  if (!(await isSessionActive(auth.sessionId))) {
    throw unauthorized("invalid_token", "Session has been revoked");
  }
  return { auth, user };
}
