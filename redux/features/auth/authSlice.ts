import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AuthResponse, SessionUser } from "@/types";

/**
 * Session state. The access token lives ONLY here — in memory. It is never
 * persisted to localStorage/sessionStorage/cookies, so it disappears with the
 * tab and can't be read from storage by injected scripts. On reload we get a
 * new one silently from the HttpOnly refresh cookie (see authThunks).
 */
export type AuthStatus =
  | "idle" //            not checked yet (first paint)
  | "loading" //         silent refresh in progress
  | "authenticated"
  | "unauthenticated";

export interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  /** Epoch ms. */
  expiresAt: number | null;
  user: SessionUser | null;
  signingIn: boolean;
  error: string | null;
}

const initialState: AuthState = {
  status: "idle",
  accessToken: null,
  expiresAt: null,
  user: null,
  signingIn: false,
  error: null,
};

export type ClearReason = "logout" | "expired" | "compromised" | "other_tab" | "no_session";

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    refreshStarted(state) {
      // Only show a loading state if we don't already have a usable session.
      if (state.status !== "authenticated") state.status = "loading";
    },
    sessionEstablished(state, action: PayloadAction<AuthResponse>) {
      state.status = "authenticated";
      state.accessToken = action.payload.accessToken;
      state.expiresAt = action.payload.expiresAt;
      state.user = action.payload.user;
      state.error = null;
    },
    sessionCleared(state, action: PayloadAction<{ reason: ClearReason; message?: string }>) {
      state.status = "unauthenticated";
      state.accessToken = null;
      state.expiresAt = null;
      state.user = null;
      state.signingIn = false;
      state.error = action.payload.message ?? null;
    },
    /** Transient network failure during refresh: keep whatever we had. */
    refreshFailedOffline(state) {
      if (!state.accessToken) state.status = "unauthenticated";
    },
    signInStarted(state) {
      state.signingIn = true;
      state.error = null;
    },
    signInFailed(state, action: PayloadAction<string | null>) {
      state.signingIn = false;
      state.error = action.payload;
    },
    signInFinished(state) {
      state.signingIn = false;
    },
    userUpdated(state, action: PayloadAction<Partial<SessionUser>>) {
      if (state.user) state.user = { ...state.user, ...action.payload };
    },
  },
  selectors: {
    selectAuth: (s) => s,
    selectAuthStatus: (s) => s.status,
    selectAccessToken: (s) => s.accessToken,
    selectCurrentUser: (s) => s.user,
    selectIsAuthenticated: (s) => s.status === "authenticated",
    selectIsAdmin: (s) => s.user?.role === "admin",
    selectRole: (s) => s.user?.role ?? null,
    /** True until we know whether the visitor is signed in. */
    selectAuthResolving: (s) => s.status === "idle" || s.status === "loading",
  },
});

export const {
  refreshStarted,
  sessionEstablished,
  sessionCleared,
  refreshFailedOffline,
  signInStarted,
  signInFailed,
  signInFinished,
  userUpdated,
} = authSlice.actions;

export const {
  selectAuth,
  selectAuthStatus,
  selectAccessToken,
  selectCurrentUser,
  selectIsAuthenticated,
  selectIsAdmin,
  selectAuthResolving,
} = authSlice.selectors;

export default authSlice;
