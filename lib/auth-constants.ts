/** Constants shared by the proxy, server and client. Nothing secret lives here. */

/** Non-HttpOnly marker cookie meaning "a refresh session probably exists". */
export const AUTH_HINT_COOKIE = "sf_auth";

/** Custom header required by auth endpoints (forces CORS preflight cross-origin). */
export const AJAX_HEADER = { "x-requested-with": "storefront" } as const;

/** Refresh this long before the access token expires. */
export const ACCESS_TOKEN_REFRESH_SKEW_MS = 60_000;

/** Pages that require a signed-in user (checked optimistically in proxy.ts). */
export const PROTECTED_PREFIXES = ["/profile", "/checkout", "/admin"] as const;

/** Error codes the API uses for an expired/invalid access token. */
export const TOKEN_ERROR_CODES = new Set(["token_expired", "invalid_token", "unauthenticated"]);
