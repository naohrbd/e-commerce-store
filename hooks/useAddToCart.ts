"use client";

import { useCallback } from "react";
import { useAddToCartMutation } from "@/redux/api/cartApi";
import { useAppDispatch } from "@/redux/hooks";
import { cartOpened, cartPulsed, toastAdded } from "@/redux/features/ui/uiSlice";

/**
 * Add-to-cart with the standard feedback: badge pulse + toast (+ optionally
 * open the drawer). Errors are toasted by the global mutation listener.
 */
export function useAddToCart() {
  const dispatch = useAppDispatch();
  const [add, state] = useAddToCartMutation();

  const addToCart = useCallback(
    async (variantId: string, quantity: number, opts: { name?: string; openDrawer?: boolean } = {}) => {
      const result = await add({ variantId, quantity });
      if ("data" in result) {
        dispatch(cartPulsed());
        dispatch(toastAdded({ kind: "success", title: "Added to cart", description: opts.name }));
        if (opts.openDrawer) dispatch(cartOpened());
        return true;
      }
      return false;
    },
    [add, dispatch],
  );

  return { addToCart, isAdding: state.isLoading };
}
