"use client";

import Link from "next/link";
import { ShoppingBagIcon } from "lucide-react";
import { Sheet } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CartLineItem } from "@/components/cart/CartLineItem";
import { CartTotals } from "@/components/cart/CartTotals";
import { useGetCartQuery } from "@/redux/api/cartApi";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { cartClosed, cartOpened, selectCartOpen } from "@/redux/features/ui/uiSlice";
import { cn } from "@/lib/utils";

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const open = useAppSelector(selectCartOpen);
  const { data: cart, isLoading } = useGetCartQuery();
  const close = () => dispatch(cartClosed());

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => dispatch(o ? cartOpened() : cartClosed())}
      title={`Your cart${cart?.totals.itemCount ? ` (${cart.totals.itemCount})` : ""}`}
      footer={
        cart && cart.lines.length > 0 ? (
          <div className="grid gap-4">
            <CartTotals totals={cart.totals} />
            <div className="grid grid-cols-2 gap-2">
              <Link href="/cart" onClick={close} className={buttonVariants({ variant: "outline", size: "lg" })}>
                View cart
              </Link>
              <Link
                href="/checkout"
                onClick={close}
                aria-disabled={cart.hasIssues}
                className={cn(buttonVariants({ size: "lg" }), cart.hasIssues && "pointer-events-none opacity-50")}
              >
                Checkout
              </Link>
            </div>
          </div>
        ) : null
      }
    >
      {isLoading ? (
        <div className="grid gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : !cart || cart.lines.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <ShoppingBagIcon className="size-10 text-muted-foreground" />
          <p className="font-medium">Your cart is empty</p>
          <Link href="/" onClick={close} className={buttonVariants({ variant: "outline" })}>
            Continue shopping
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {cart.lines.map((line) => (
            <CartLineItem key={line.variantId} line={line} compact />
          ))}
        </ul>
      )}
    </Sheet>
  );
}
