import { combineSlices, configureStore, type ThunkAction, type UnknownAction } from "@reduxjs/toolkit";
import { api } from "@/redux/api/baseApi";
import authSlice from "@/redux/features/auth/authSlice";
import uiSlice from "@/redux/features/ui/uiSlice";
import { listenerMiddleware } from "@/redux/listeners";

const rootReducer = combineSlices(authSlice, uiSlice, api);

/**
 * Store FACTORY, not a singleton: with the App Router a module-level store
 * would be shared between requests on the server and leak one user's state
 * into another's render. StoreProvider creates one store per browser tab.
 */
export function makeStore() {
  // RTK's dev-only invariant checks time each dispatch with Date.now(). RTK Query
  // hooks dispatch during the server prerender, which Cache Components forbids,
  // so run those checks in the browser only (they're off in production anyway).
  const devChecks = typeof window !== "undefined";
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefault) =>
      getDefault({ immutableCheck: devChecks, serializableCheck: devChecks, actionCreatorCheck: devChecks })
        // Listener middleware goes first so it sees actions before RTK Query.
        .prepend(listenerMiddleware.middleware)
        .concat(api.middleware),
    devTools: process.env.NODE_ENV !== "production"
      ? {
          // Never show the raw access token in Redux DevTools.
          actionSanitizer: <A,>(action: A): A => {
            const a = action as { type: string; payload?: object };
            return (a.type === "auth/sessionEstablished"
              ? { ...a, payload: { ...a.payload, accessToken: "<redacted>" } }
              : action) as A;
          },
          stateSanitizer: <S,>(state: S): S => {
            const s = state as RootState;
            return (s.auth?.accessToken ? { ...s, auth: { ...s.auth, accessToken: "<redacted>" } } : state) as S;
          },
        }
      : false,
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<R = void> = ThunkAction<R, RootState, undefined, UnknownAction>;
