"use client";

import Link from "next/link";
import { ChevronRightIcon, PackageIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/StatusBadges";
import { useGetMyOrdersInfiniteQuery } from "@/redux/api/ordersApi";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { formatDate, formatMoney } from "@/lib/format";

export function OrdersList() {
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useGetMyOrdersInfiniteQuery();
  const orders = data?.pages.flatMap((p) => p.items) ?? [];

  if (isLoading) {
    return (
      <ul className="grid gap-3" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            <Skeleton className="h-20 rounded-2xl" />
          </li>
        ))}
      </ul>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="surface grid max-w-md gap-3 rounded-2xl p-6">
        <p className="font-medium">We couldn&apos;t load your orders.</p>
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error)}</p>
        <Button variant="outline" className="justify-self-start" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="surface flex flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
        <PackageIcon className="size-12 text-muted-foreground" />
        <h2 className="text-lg font-semibold">No orders yet</h2>
        <p className="text-sm text-muted-foreground">When you place an order, it will show up here.</p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <ul className="grid gap-3">
        {orders.map((o) => (
          <li key={o.id}>
            <Link
              href={`/profile/orders/${o.id}`}
              className="surface lift flex items-center gap-4 rounded-2xl p-4 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:p-5"
            >
              <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <p className="font-semibold">#{o.orderNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(o.createdAt)} · {o.itemCount} {o.itemCount === 1 ? "item" : "items"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <OrderStatusBadge status={o.status} />
                  <PaymentStatusBadge status={o.paymentStatus} />
                  <span className="text-base font-bold tabular-nums sm:ml-2">{formatMoney(o.total)}</span>
                </div>
              </div>
              <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <Button
          variant="outline"
          size="lg"
          className="justify-self-center"
          disabled={isFetchingNextPage}
          onClick={() => fetchNextPage()}
        >
          {isFetchingNextPage ? "Loading…" : "Load more orders"}
        </Button>
      )}
    </div>
  );
}
