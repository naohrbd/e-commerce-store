"use client";

import { useEffect } from "react";
import { ACCESS_TOKEN_REFRESH_SKEW_MS } from "@/lib/auth-constants";
import { useAppDispatch, useAppStore } from "@/redux/hooks";
import { subscribeAuth } from "@/redux/features/auth/authChannel";
import { sessionCleared } from "@/redux/features/auth/authSlice";
import { ensureSession, refreshSession } from "@/redux/features/auth/authThunks";
import { recentlyViewedHydrated } from "@/redux/features/ui/uiSlice";
import { RECENTLY_VIEWED_KEY } from "@/redux/listeners";

/**
 * Renders nothing. Wires up session lifecycle side-effects:
 *  - silent sign-in on load (refresh cookie → access token in memory)
 *  - cross-tab login/logout sync
 *  - catch-up refresh when a background tab becomes visible again
 *    (browsers throttle timers in hidden tabs, so the proactive timer may be late)
 */
export function AuthBootstrap() {
  const dispatch = useAppDispatch();
  const store = useAppStore();

  useEffect(() => {
    void dispatch(ensureSession());

    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (raw) dispatch(recentlyViewedHydrated(JSON.parse(raw)));
    } catch {
      /* ignore corrupt / unavailable storage */
    }
  }, [dispatch]);

  useEffect(
    () =>
      subscribeAuth((message) => {
        if (message.type === "logout") dispatch(sessionCleared({ reason: "other_tab" }));
        if (message.type === "login") void dispatch(refreshSession());
      }),
    [dispatch],
  );

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const { status, expiresAt } = store.getState().auth;
      if (status === "authenticated" && expiresAt && expiresAt - Date.now() < ACCESS_TOKEN_REFRESH_SKEW_MS) {
        void dispatch(refreshSession());
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [dispatch, store]);

  return null;
}
