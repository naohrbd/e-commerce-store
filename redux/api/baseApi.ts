import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { AJAX_HEADER, TOKEN_ERROR_CODES } from "@/lib/auth-constants";
import type { ApiErrorBody } from "@/types";
import type { AppDispatch, RootState } from "@/redux/store";
import { awaitPendingRefresh, ensureSession, refreshSession } from "@/redux/features/auth/authThunks";
import { sessionCleared } from "@/redux/features/auth/authSlice";

const rawBaseQuery = fetchBaseQuery({
  baseUrl: "/api",
  credentials: "same-origin",
  prepareHeaders(headers, { getState }) {
    const token = (getState() as RootState).auth.accessToken;
    if (token) headers.set("authorization", `Bearer ${token}`);
    for (const [k, v] of Object.entries(AJAX_HEADER)) headers.set(k, v);
    return headers;
  },
});

function isTokenError(error: FetchBaseQueryError | undefined) {
  if (!error || error.status !== 401) return false;
  const code = (error.data as ApiErrorBody | undefined)?.error?.code;
  return code ? TOKEN_ERROR_CODES.has(code) : true;
}

/**
 * The reauth pipeline every endpoint goes through:
 *
 *   1. Make sure the initial silent sign-in has resolved, and wait for any
 *      refresh already in flight, so we never send a stale token.
 *   2. Send the request with the in-memory access token.
 *   3. On a token 401: run ONE shared refresh (deduped across all concurrent
 *      requests), then retry the original request once.
 *   4. If refresh fails, the session is gone → clear auth state.
 */
export const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const dispatch = api.dispatch as AppDispatch;
  await dispatch(ensureSession());
  await dispatch(awaitPendingRefresh());

  const tokenUsed = (api.getState() as RootState).auth.accessToken;
  let result = await rawBaseQuery(args, api, extraOptions);

  if (tokenUsed && isTokenError(result.error)) {
    // If another request already refreshed while we were in flight, just retry.
    const current = (api.getState() as RootState).auth.accessToken;
    const refreshed = current && current !== tokenUsed ? true : await dispatch(refreshSession());
    if (refreshed) {
      result = await rawBaseQuery(args, api, extraOptions);
    } else if ((api.getState() as RootState).auth.status === "authenticated") {
      dispatch(sessionCleared({ reason: "expired" }));
    }
  }
  return result;
};

export const TAGS = [
  "Cart",
  "Profile",
  "Orders",
  "Order",
  "Facets",
  "AdminProducts",
  "AdminOrders",
  "Promotions",
  "Attributes",
  "Users",
  "Finance",
  "Overview",
  "Reviews",
  "MyReview",
  "AdminReviews",
  "Analytics",
  "Design",
] as const;

/**
 * Single API slice; feature files extend it with `injectEndpoints` so each
 * area (catalog, cart, orders, admin…) stays in its own module but shares one
 * cache, one middleware and one reauth pipeline.
 */
export const api = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: TAGS,
  refetchOnFocus: false,
  refetchOnReconnect: true,
  keepUnusedDataFor: 60,
  endpoints: () => ({}),
});

/** Extracts a user-facing message from an RTK Query error. */
export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: ApiErrorBody }).data;
    if (data?.error?.message) return data.error.message;
  }
  if (error && typeof error === "object" && "status" in error && (error as { status: unknown }).status === "FETCH_ERROR") {
    return "You appear to be offline. Check your connection and try again.";
  }
  return fallback;
}

export function apiErrorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "data" in error) {
    return (error as { data?: ApiErrorBody }).data?.error?.code;
  }
}
