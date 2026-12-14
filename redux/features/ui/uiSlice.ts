import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import type { ProductCard } from "@/types";

export type ToastKind = "success" | "error" | "info";

export interface Toast {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

export interface UiState {
  cartOpen: boolean;
  toasts: Toast[];
  /** Public catalog snapshots only — safe to keep in localStorage. */
  recentlyViewed: ProductCard[];
  /** Bumped on every successful add-to-cart to drive the badge animation. */
  cartPulse: number;
}

const initialState: UiState = { cartOpen: false, toasts: [], recentlyViewed: [], cartPulse: 0 };

const MAX_RECENT = 12;
const MAX_TOASTS = 4;

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    cartOpened(state) {
      state.cartOpen = true;
    },
    cartClosed(state) {
      state.cartOpen = false;
    },
    cartPulsed(state) {
      state.cartPulse += 1;
    },
    toastAdded: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts = [...state.toasts, action.payload].slice(-MAX_TOASTS);
      },
      prepare(toast: Omit<Toast, "id">) {
        return { payload: { ...toast, id: nanoid() } };
      },
    },
    toastDismissed(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    recentlyViewedAdded(state, action: PayloadAction<ProductCard>) {
      state.recentlyViewed = [
        action.payload,
        ...state.recentlyViewed.filter((p) => p.id !== action.payload.id),
      ].slice(0, MAX_RECENT);
    },
    recentlyViewedHydrated(state, action: PayloadAction<ProductCard[]>) {
      state.recentlyViewed = action.payload.slice(0, MAX_RECENT);
    },
  },
  selectors: {
    selectCartOpen: (s) => s.cartOpen,
    selectToasts: (s) => s.toasts,
    selectRecentlyViewed: (s) => s.recentlyViewed,
    selectCartPulse: (s) => s.cartPulse,
  },
});

export const {
  cartOpened,
  cartClosed,
  cartPulsed,
  toastAdded,
  toastDismissed,
  recentlyViewedAdded,
  recentlyViewedHydrated,
} = uiSlice.actions;
export const { selectCartOpen, selectToasts, selectRecentlyViewed, selectCartPulse } = uiSlice.selectors;
export default uiSlice;
