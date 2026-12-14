import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { isProduction } from "@/env";
import { AUTH_HINT_COOKIE } from "@/lib/auth-constants";

/**
 * Cookie policy
 * ─────────────
 * refresh token  HttpOnly · Secure(prod) · SameSite=Strict · Path=/api/auth
 *                The narrow path means the browser only ever sends it to the
 *                auth endpoints — never to pages, assets or other APIs.
 * guest cart id  HttpOnly · Secure(prod) · SameSite=Lax · Path=/api
 *                Opaque random id only. No prices, items or PII.
 * auth hint      NOT HttpOnly, value "1". Carries no secret; it only lets the
 *                proxy redirect guests away from private pages and lets the
 *                client skip a pointless refresh call. Never trusted for authz.
 */
const REFRESH_COOKIE = isProduction ? "__Secure-sf_rt" : "sf_rt";
const CART_COOKIE = isProduction ? "__Secure-sf_cart" : "sf_cart";

export const REFRESH_COOKIE_PATH = "/api/auth";

export function readRefreshCookie(req: NextRequest) {
  return req.cookies.get(REFRESH_COOKIE)?.value ?? null;
}

export function setSessionCookies(res: NextResponse, refreshToken: string, expiresAt: Date) {
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
    expires: expiresAt,
    priority: "high",
  });
  res.cookies.set(AUTH_HINT_COOKIE, "1", {
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set(REFRESH_COOKIE, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
    maxAge: 0,
  });
  res.cookies.set(AUTH_HINT_COOKIE, "", { path: "/", maxAge: 0 });
}

export function readCartCookie(req: NextRequest) {
  return req.cookies.get(CART_COOKIE)?.value ?? null;
}

export function setCartCookie(res: NextResponse, value: string, expiresAt: Date) {
  res.cookies.set(CART_COOKIE, value, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api",
    expires: expiresAt,
  });
}

export function clearCartCookie(res: NextResponse) {
  res.cookies.set(CART_COOKIE, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api",
    maxAge: 0,
  });
}
