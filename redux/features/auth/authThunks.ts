import { createAsyncThunk } from "@reduxjs/toolkit";
import { AJAX_HEADER, AUTH_HINT_COOKIE } from "@/lib/auth-constants";
import type { ApiErrorBody, AuthResponse } from "@/types";
import type { AppDispatch, AppThunk, RootState } from "@/redux/store";
import { broadcastAuth } from "@/redux/features/auth/authChannel";
import {
  refreshFailedOffline,
  refreshStarted,
  sessionCleared,
  sessionEstablished,
  signInFailed,
  signInFinished,
  signInStarted,
} from "@/redux/features/auth/authSlice";

const authFetch = (path: string, init: RequestInit = {}) =>
  fetch(`/api/auth/${path}`, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: { ...AJAX_HEADER, ...init.headers },
  });

/* ------------------------------------------------------------------ */
/* Refresh — single-flight per store                                   */
/* ------------------------------------------------------------------ */

// Keyed by the store's dispatch so concurrent callers (boot, the reauth
// baseQuery, the proactive timer, another tab) share ONE network request.
// Firing several refreshes with the same cookie would trip reuse detection.
const inflight = new WeakMap<AppDispatch, Promise<boolean>>();

export const refreshSession =
  (): AppThunk<Promise<boolean>> =>
  (dispatch) => {
    const existing = inflight.get(dispatch);
    if (existing) return existing;

    const run = (async () => {
      dispatch(refreshStarted());
      try {
        const res = await authFetch("refresh");
        if (res.ok) {
          dispatch(sessionEstablished((await res.json()) as AuthResponse));
          return true;
        }
        const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
        const compromised = body?.error.code === "session_compromised";
        dispatch(
          sessionCleared({
            reason: compromised ? "compromised" : "expired",
            message: compromised ? body?.error.message : undefined,
          }),
        );
        return false;
      } catch {
        dispatch(refreshFailedOffline());
        return false;
      } finally {
        inflight.delete(dispatch);
      }
    })();

    inflight.set(dispatch, run);
    return run;
  };

/** Resolves once any in-flight refresh has settled (used by the baseQuery). */
export const awaitPendingRefresh =
  (): AppThunk<Promise<void>> =>
  async (dispatch) => {
    await inflight.get(dispatch);
  };

function hasAuthHint() {
  return typeof document !== "undefined" && document.cookie.split("; ").some((c) => c.startsWith(`${AUTH_HINT_COOKIE}=`));
}

/**
 * Resolves the initial session exactly once. Called by AuthBootstrap and,
 * defensively, by the baseQuery — child components' effects run before their
 * parents', so a query can fire before the bootstrap effect does.
 */
export const ensureSession =
  (): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const { status } = (getState() as RootState).auth;
    if (status === "authenticated" || status === "unauthenticated") return;
    if (status === "loading") return void (await inflight.get(dispatch));
    if (!hasAuthHint()) {
      dispatch(sessionCleared({ reason: "no_session" }));
      return;
    }
    await dispatch(refreshSession());
  };

/* ------------------------------------------------------------------ */
/* Sign in / sign out                                                  */
/* ------------------------------------------------------------------ */

/** Google popup → Firebase ID token → our session. */
export const signInWithGoogle = createAsyncThunk<AuthResponse, void, { rejectValue: string | null }>(
  "auth/signInWithGoogle",
  async (_, { dispatch, rejectWithValue }) => {
    dispatch(signInStarted());
    try {
      const { getGoogleIdToken, GoogleSignInCancelled } = await import("@/lib/firebase");
      let idToken: string;
      try {
        idToken = await getGoogleIdToken();
      } catch (err) {
        if (err instanceof GoogleSignInCancelled) {
          dispatch(signInFailed(null));
          return rejectWithValue(null);
        }
        throw err;
      }

      const res = await authFetch("session", {
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
        throw new Error(body?.error.message ?? "Sign-in failed. Please try again.");
      }
      const data = (await res.json()) as AuthResponse;
      dispatch(sessionEstablished(data));
      dispatch(signInFinished());
      broadcastAuth({ type: "login" });
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign-in failed";
      dispatch(signInFailed(message));
      return rejectWithValue(message);
    }
  },
);

export const signOut = createAsyncThunk<void, { allDevices?: boolean } | void>(
  "auth/signOut",
  async (arg, { dispatch, getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    try {
      await authFetch("logout", {
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ allDevices: Boolean(arg && arg.allDevices) }),
      });
    } finally {
      // Clear locally even if the network call failed — never leave the UI "half signed in".
      dispatch(sessionCleared({ reason: "logout" }));
      broadcastAuth({ type: "logout" });
    }
  },
);
