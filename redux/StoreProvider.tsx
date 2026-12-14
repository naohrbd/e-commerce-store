"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { setupListeners } from "@reduxjs/toolkit/query";
import { makeStore } from "@/redux/store";
import { AuthBootstrap } from "@/redux/features/auth/AuthBootstrap";

export default function StoreProvider({ children }: { children: ReactNode }) {
  // Lazy initialiser: exactly one store per mounted provider (per tab).
  // `serverState` is the store's initial state — identical to what the server
  // rendered with. Suspense boundaries hydrate later than the rest of the page,
  // after the auth bootstrap may already have changed the store; react-redux
  // uses this snapshot while hydrating so those boundaries match the server
  // HTML, then re-renders them with the live state.
  const [{ store, serverState }] = useState(() => {
    const s = makeStore();
    return { store: s, serverState: s.getState() };
  });

  // Enables refetchOnReconnect / refetchOnFocus behaviours.
  useEffect(() => setupListeners(store.dispatch), [store]);

  return (
    <Provider store={store} serverState={serverState}>
      <AuthBootstrap />
      {children}
    </Provider>
  );
}
