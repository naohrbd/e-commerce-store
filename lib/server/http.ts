import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getEnv } from "@/env";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const unauthorized = (code = "unauthenticated", message = "Sign in required") =>
  new ApiError(401, code, message);
export const forbidden = (message = "You do not have access to this resource") =>
  new ApiError(403, "forbidden", message);
export const notFound = (message = "Not found") => new ApiError(404, "not_found", message);
export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, "bad_request", message, details);
export const conflict = (code: string, message: string, details?: unknown) =>
  new ApiError(409, code, message, details);

/** Private responses must never be stored by a CDN or shared cache. */
export const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };
/** Public catalog data may be cached briefly at the edge. */
export const PUBLIC_CACHE = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export function json<T>(data: T, init?: ResponseInit & { cache?: "private" | "public" }) {
  const headers = new Headers(init?.headers);
  const preset = init?.cache === "public" ? PUBLIC_CACHE : PRIVATE_NO_STORE;
  for (const [k, v] of Object.entries(preset)) if (!headers.has(k)) headers.set(k, v);
  return NextResponse.json(data, { ...init, headers });
}

export function errorResponse(err: ApiError) {
  return json(
    { error: { code: err.code, message: err.message, details: err.details } },
    { status: err.status },
  );
}

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defence for cookie-authenticated endpoints. Browsers always attach an
 * Origin header to cross-origin and same-origin POSTs; we reject anything that
 * did not originate from this app. Bearer-token requests are inherently
 * CSRF-safe, but checking uniformly is cheaper than reasoning per-route.
 */
export function assertSameOrigin(req: NextRequest) {
  if (!UNSAFE_METHODS.has(req.method)) return;

  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = new Set([new URL(getEnv().APP_URL).origin, req.nextUrl.origin]);
    if (!allowed.has(origin)) throw forbidden("Cross-origin request blocked");
    return;
  }
  // No Origin: only tolerate it when the browser tells us it's not cross-site.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw forbidden("Cross-site request blocked");
  }
}

/**
 * Auth endpoints additionally require a custom header. Setting a non-simple
 * header forces a CORS preflight for any cross-origin caller, which we never
 * approve — so a malicious page cannot drive login/refresh/logout.
 */
export function assertAjaxHeader(req: NextRequest) {
  if (req.headers.get("x-requested-with") !== "storefront") {
    throw forbidden("Missing required request header");
  }
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new ApiError(415, "unsupported_media_type", "Expected application/json");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Malformed JSON body");
  }
  return schema.parse(body);
}

export function parseQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

type Handler<Ctx> = (req: NextRequest, ctx: Ctx) => Promise<Response>;

/**
 * Wraps a route handler with origin checks and uniform error mapping.
 * Unexpected errors are logged server-side and never leak internals.
 */
export function handler<Ctx = unknown>(
  fn: Handler<Ctx>,
  options: { skipOriginCheck?: boolean } = {},
): Handler<Ctx> {
  return async (req, ctx) => {
    try {
      if (!options.skipOriginCheck) assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      // Let Next.js internal control-flow errors (prerender bail-outs, etc.) through.
      unstable_rethrow(err);
      if (err instanceof ApiError) return errorResponse(err);
      if (err instanceof ZodError) {
        return errorResponse(
          new ApiError(400, "validation_error", err.issues[0]?.message ?? "Invalid input", err.issues),
        );
      }
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, err);
      return errorResponse(new ApiError(500, "internal_error", "Something went wrong"));
    }
  };
}
