"use client";

import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, ShoppingBagIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CartLineItem } from "@/components/cart/CartLineItem";
import { CartTotals } from "@/components/cart/CartTotals";
import { PromoCodeForm } from "@/components/cart/PromoCodeForm";
import { useGetCartQuery } from "@/redux/api/cartApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAuth } from "@/redux/features/auth/useAuth";
import { DELIVERY_METHODS } from "@/lib/shop-config";
import { cn } from "@/lib/utils";

function CartSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]" aria-busy>
      <div className="surface grid gap-4 rounded-2xl p-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="size-20 rounded-xl" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}

/** Full cart page. Totals are the server's standard-delivery estimate. */
export function CartPageView() {
  const { data: cart, isLoading, isError, error, refetch } = useGetCartQuery();
  const { isAuthenticated } = useAuth();

  if (isLoading) return <CartSkeleton />;

  if (isError || !cart) {
    return (
      <div role="alert" className="surface mx-auto grid max-w-md gap-3 rounded-2xl p-8 text-center">
        <p className="font-medium">We couldn&apos;t load your cart.</p>
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className={cn(buttonVariants({ variant: "outline" }), "mx-auto")}>
          Try again
        </button>
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="surface mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
        <ShoppingBagIcon className="size-12 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Your cart is empty</h2>
        <p className="text-sm text-muted-foreground">Browse the catalog and add something you love.</p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Continue shopping
        </Link>
      </div>
    );
  }

  const checkoutHref = isAuthenticated ? "/checkout" : "/login?next=/checkout";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <section aria-labelledby="cart-items-heading" className="surface rounded-2xl p-5">
        <h2 id="cart-items-heading" className="sr-only">
          Items
        </h2>
        {cart.hasIssues && (
          <div role="alert" className="mb-2 flex gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <p>Some items need your attention (stock or price changed). Update or remove them to continue to checkout.</p>
          </div>
        )}
        <ul className="divide-y divide-border">
          {cart.lines.map((line) => (
            <CartLineItem key={line.variantId} line={line} />
          ))}
        </ul>
      </section>

      <aside aria-labelledby="cart-summary-heading" className="glass grid gap-5 rounded-2xl p-5 lg:sticky lg:top-24">
        <h2 id="cart-summary-heading" className="text-lg font-semibold">
          Order summary
        </h2>
        <PromoCodeForm promo={cart.promo} />
        <CartTotals totals={cart.totals} />
        <p className="text-xs text-muted-foreground">
          Delivery is estimated with {DELIVERY_METHODS.standard.label.toLowerCase()}. You can choose express at checkout.
        </p>
        <Link
          href={checkoutHref}
          aria-disabled={cart.hasIssues}
          tabIndex={cart.hasIssues ? -1 : undefined}
          className={cn(buttonVariants({ size: "xl" }), "w-full", cart.hasIssues && "pointer-events-none opacity-50")}
        >
          {isAuthenticated ? "Proceed to checkout" : "Sign in to check out"}
          <ArrowRightIcon />
        </Link>
        <Link href="/" className="text-center text-sm text-muted-foreground hover:text-foreground hover:underline">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
