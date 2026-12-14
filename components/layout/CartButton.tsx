"use client";

import { ShoppingBagIcon } from "lucide-react";
import { useGetCartQuery } from "@/redux/api/cartApi";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { cartOpened, selectCartPulse } from "@/redux/features/ui/uiSlice";

export function CartButton() {
  const dispatch = useAppDispatch();
  const { data } = useGetCartQuery();
  const pulse = useAppSelector(selectCartPulse);
  const count = data?.totals.itemCount ?? 0;

  return (
    <button
      type="button"
      onClick={() => dispatch(cartOpened())}
      aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}
      className="relative inline-flex size-10 items-center justify-center rounded-full hover:bg-white/60"
    >
      <ShoppingBagIcon className="size-5" />
      {count > 0 && (
        <span
          // Changing the key restarts the bump animation on every add.
          key={pulse}
          className="animate-cart-bump absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}
