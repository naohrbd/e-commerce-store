import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { errors as joseErrors, jwtVerify, SignJWT } from "jose";
import { getEnv } from "@/env";
import { unauthorized } from "@/lib/server/http";
import { parseRole, type Role } from "@/lib/permissions";

export const ACCESS_TOKEN_TTL_SECONDS = 10 * 60; // 10 minutes
const AUDIENCE = "storefront-api";
const TOKEN_TYPE = "at+jwt"; // RFC 9068 — stops other JWT kinds being replayed as access tokens

export interface AccessTokenClaims {
  userId: string;
  sessionId: string;
  role: Role;
}

let keyCache: Uint8Array | undefined;
const accessKey = () => (keyCache ??= new TextEncoder().encode(getEnv().JWT_ACCESS_SECRET));
const issuer = () => new URL(getEnv().APP_URL).origin;

export async function signAccessToken(claims: AccessTokenClaims) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const exp = nowSeconds + ACCESS_TOKEN_TTL_SECONDS;
  const token = await new SignJWT({ sid: claims.sessionId, role: claims.role })
    .setProtectedHeader({ alg: "HS256", typ: TOKEN_TYPE })
    .setSubject(claims.userId)
    .setIssuer(issuer())
    .setAudience(AUDIENCE)
    .setIssuedAt(nowSeconds)
    .setExpirationTime(exp)
    .setJti(randomUUID())
    .sign(accessKey());
  return { token, expiresAt: exp * 1000 };
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, accessKey(), {
      algorithms: ["HS256"], // pin the algorithm — never trust the header's alg
      issuer: issuer(),
      audience: AUDIENCE,
      typ: TOKEN_TYPE,
      clockTolerance: 5,
    });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      throw unauthorized("invalid_token", "Malformed access token");
    }
    return {
      userId: payload.sub,
      sessionId: payload.sid,
      role: parseRole(payload.role),
    };
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) throw unauthorized("token_expired", "Access token expired");
    if (err instanceof joseErrors.JOSEError) {
      throw unauthorized("invalid_token", "Invalid access token");
    }
    throw err;
  }
}

// ---------------- Refresh tokens ----------------
// Format: "<sessionId>.<secret>". Only sha256(secret) is persisted, so a
// database leak does not let anyone mint sessions.

export function generateRefreshSecret() {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export function safeEqualHex(a: string, b: string) {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function formatRefreshToken(sessionId: string, secret: string) {
  return `${sessionId}.${secret}`;
}

export function parseRefreshToken(raw: string | null) {
  if (!raw) return null;
  const match = /^([a-f\d]{24})\.([A-Za-z0-9_-]{43})$/.exec(raw);
  return match ? { sessionId: match[1]!, secret: match[2]! } : null;
}

/** Opaque random id for the guest cart cookie. */
export function generateOpaqueId() {
  return randomBytes(32).toString("base64url");
}
