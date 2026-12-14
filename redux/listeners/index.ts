import { createListenerMiddleware, isRejectedWithValue, type TypedStartListening } from "@reduxjs/toolkit";
import { ACCESS_TOKEN_REFRESH_SKEW_MS } from "@/lib/auth-constants";
import { api, apiErrorMessage } from "@/redux/api/baseApi";
import { sessionCleared, sessionEstablished } from "@/redux/features/auth/authSlice";
import { refreshSession, signInWithGoogle } from "@/redux/features/auth/authThunks";
import { recentlyViewedAdded, toastAdded } from "@/redux/features/ui/uiSlice";
import type { AppDispatch, RootState } from "@/redux/store";

export const listenerMiddleware = createListenerMiddleware();
const startListening = listenerMiddleware.startListening as TypedStartListening<RootState, AppDispatch>;

/**
 * 1. Proactive refresh — renew the access token shortly BEFORE it expires so
 *    requests rarely hit a 401. Each new token cancels the previous timer;
 *    signing out cancels it too.
 */
startListening({
  actionCreator: sessionEstablished,
  effect: async (action, listenerApi) => {
    listenerApi.cancelActiveListeners();
    const delay = Math.max(action.payload.expiresAt - Date.now() - ACCESS_TOKEN_REFRESH_SKEW_MS, 5_000);
    const signedOut = await listenerApi.condition(sessionCleared.match, delay);
    if (!signedOut) await listenerApi.dispatch(refreshSession());
  },
});

/**
 * 2. After sign-in, refetch everything user-scoped: the guest cart was merged
 *    server-side, and orders/profile now belong to someone.
 */
startListening({
  actionCreator: signInWithGoogle.fulfilled,
  effect: (_action, listenerApi) => {
    listenerApi.dispatch(api.util.invalidateTags(["Cart", "Profile", "Orders"]));
  },
});

/**
 * 3. On sign-out (or session loss), purge the whole RTK Query cache so no
 *    private data — profile, addresses, orders, admin lists — lingers in
 *    memory for the next person using this browser.
 */
startListening({
  predicate: (action, _current, previous) =>
    sessionCleared.match(action) && previous.auth.status === "authenticated",
  effect: (action, listenerApi) => {
    listenerApi.dispatch(api.util.resetApiState());
    const { reason, message } = (action as ReturnType<typeof sessionCleared>).payload;
    if (reason === "expired" || reason === "compromised") {
      listenerApi.dispatch(
        toastAdded({
          kind: reason === "compromised" ? "error" : "info",
          title: reason === "compromised" ? "Signed out for your security" : "Session ended",
          description: message ?? "Please sign in again to continue.",
        }),
      );
    }
  },
});

/** 4. Surface failed mutations as toasts (queries render their own error UI). */
startListening({
  predicate: (action) =>
    isRejectedWithValue(action) &&
    (action.meta as { arg?: { type?: string } }).arg?.type === "mutation",
  effect: (action, listenerApi) => {
    const payload = (action as { payload?: unknown }).payload;
    // Auth failures are handled by the reauth flow / sessionCleared listener.
    if ((payload as { status?: unknown })?.status === 401) return;
    listenerApi.dispatch(toastAdded({ kind: "error", title: apiErrorMessage(payload) }));
  },
});

/** 5. Persist recently-viewed products (public data only). */
export const RECENTLY_VIEWED_KEY = "sf:recently-viewed";
startListening({
  actionCreator: recentlyViewedAdded,
  effect: (_action, listenerApi) => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(listenerApi.getState().ui.recentlyViewed));
    } catch {
      /* storage unavailable (private mode) — not critical */
    }
  },
});
