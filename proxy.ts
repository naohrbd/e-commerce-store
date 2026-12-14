import { NextResponse, type NextRequest } from "next/server";
import { AUTH_HINT_COOKIE } from "@/lib/auth-constants";
import { CATALOG_PARAM_KEYS } from "@/components/products/catalog-params";

/**
 * Optimistic route guard. It only checks for the *hint* cookie so guests are
 * redirected to /login before any private UI renders. This is a UX nicety,
 * NOT authorization: every private API re-verifies the access token, and admin
 * APIs re-check the role in the database.
 */
export function proxy(req: NextRequest) {
  // Search & filtered results moved from the home page to /products: send old
  // "/?q=…" / "/?category=…" links there (308, so search engines follow too).
  if (req.nextUrl.pathname === "/") {
    const search = req.nextUrl.searchParams;
    if (CATALOG_PARAM_KEYS.some((k) => search.has(k))) {
      const target = req.nextUrl.clone();
      target.pathname = "/products";
      return NextResponse.redirect(target, 308);
    }
    return NextResponse.next();
  }

  if (req.cookies.has(AUTH_HINT_COOKIE)) return NextResponse.next();

  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/", "/profile/:path*", "/checkout/:path*", "/admin/:path*"],
};
