"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeftIcon, PackageXIcon, StarIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressBlock } from "@/components/account/AddressBlock";
import { OrderItemsList } from "@/components/account/OrderItemsList";
import { OrderTotals } from "@/components/account/OrderTotals";
import { ORDER_STATUS_LABEL, OrderStatusBadge, PaymentStatusBadge } from "@/components/account/StatusBadges";
import { useGetOrderQuery, useLazyGetOrderInvoiceQuery } from "@/redux/api/ordersApi";
import { PrintInvoiceButton } from "@/components/common/PrintInvoiceButton";
import { apiErrorCode, apiErrorMessage } from "@/redux/api/baseApi";
import { DELIVERY_METHODS } from "@/lib/shop-config";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const OBJECT_ID = /^[a-f\d]{24}$/i;

export function OrderDetailSkeleton() {
  return (
    <div className="grid gap-6" aria-busy>
      <Skeleton className="h-24 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="surface flex flex-col items-center gap-3 rounded-2xl px-6 py-16 text-center">
      <PackageXIcon className="size-12 text-muted-foreground" />
      <h2 className="text-lg font-semibold">Order not found</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        This order doesn&apos;t exist or belongs to a different account.
      </p>
      <Link href="/profile/orders" className={buttonVariants({ variant: "outline", size: "lg" })}>
        Back to orders
      </Link>
    </div>
  );
}

/** Unwraps the route params promise passed down from the Server Component page. */
export function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const valid = OBJECT_ID.test(id);
  const { data: order, isLoading, isError, error, refetch } = useGetOrderQuery(id, { skip: !valid });
  const [loadInvoice] = useLazyGetOrderInvoiceQuery();

  if (!valid || (isError && apiErrorCode(error) === "not_found")) return <NotFound />;
  if (isLoading) return <OrderDetailSkeleton />;
  if (isError || !order) {
    return (
      <div role="alert" className="surface grid max-w-md gap-3 rounded-2xl p-6">
        <p className="font-medium">We couldn&apos;t load this order.</p>
        <p className="text-sm text-muted-foreground">{apiErrorMessage(error)}</p>
        <Button variant="outline" className="justify-self-start" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  // Newest event first reads naturally as "where is my order now".
  const history = [...order.statusHistory].reverse();
  const delivery = DELIVERY_METHODS[order.deliveryMethod];

  return (
    <div className="grid gap-6">
      <Link href="/profile/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> All orders
      </Link>

      <header className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="text-xl font-bold">Order #{order.orderNumber}</h2>
          <p className="text-sm text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
          <PrintInvoiceButton load={() => loadInvoice(order.id).unwrap()} size="sm" label="Invoice" className="ml-1" />
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-6">
          <section aria-labelledby="order-items" className="surface grid gap-4 rounded-2xl p-5">
            <h3 id="order-items" className="font-semibold">
              Items
            </h3>
            <OrderItemsList items={order.items} linkToProduct />
            <OrderTotals order={order} />
          </section>

          {order.status === "delivered" && (
            <section aria-labelledby="order-review" className="surface grid gap-3 rounded-2xl p-5">
              <div className="grid gap-0.5">
                <h3 id="order-review" className="font-semibold">
                  Review your purchase
                </h3>
                <p className="text-sm text-muted-foreground">Help other shoppers by sharing how it went.</p>
              </div>
              <ul className="divide-y divide-border">
                {/* One link per product (several variants of one product share a review). */}
                {[...new Map(order.items.map((i) => [i.slug, i])).values()].map((item) => (
                  <li key={item.slug} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="line-clamp-2 min-w-0 text-sm">{item.name}</span>
                    <Link
                      href={`/products/${item.slug}#reviews`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                      aria-label={`Write a review for ${item.name}`}
                    >
                      <StarIcon aria-hidden /> Write a review
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="order-timeline" className="surface grid gap-4 rounded-2xl p-5">
            <h3 id="order-timeline" className="font-semibold">
              Status history
            </h3>
            <ol className="grid gap-0">
              {history.map((event, i) => (
                <li key={`${event.status}-${event.at}`} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < history.length - 1 && (
                    <span aria-hidden className="absolute top-4 left-[7px] h-full w-px bg-border" />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "relative mt-1 size-4 shrink-0 rounded-full border-2 border-white ring-1",
                      i === 0 ? "bg-primary ring-primary" : "bg-zinc-300 ring-zinc-300 dark:bg-zinc-600 dark:ring-zinc-600",
                    )}
                  />
                  <div className="grid gap-0.5">
                    <p className="text-sm font-medium">{ORDER_STATUS_LABEL[event.status]}</p>
                    <p className="text-xs text-muted-foreground">
                      <time dateTime={event.at}>{formatDate(event.at)}</time>
                    </p>
                    {event.note && <p className="text-sm text-muted-foreground">{event.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="grid gap-6">
          <section aria-labelledby="order-ship" className="surface grid gap-3 rounded-2xl p-5">
            <h3 id="order-ship" className="font-semibold">
              Shipping address
            </h3>
            <AddressBlock address={order.shippingAddress} />
            <p className="text-sm text-muted-foreground">
              {delivery.label} · {delivery.eta}
            </p>
          </section>
          <section aria-labelledby="order-pay" className="surface grid gap-3 rounded-2xl p-5">
            <h3 id="order-pay" className="font-semibold">
              Payment
            </h3>
            <p className="text-sm">
              {order.paymentMethod === "cod" ? "Cash on Delivery — pay when your order arrives." : order.paymentMethod}
            </p>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Status:</span>
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </section>
          {order.note && (
            <section aria-labelledby="order-note" className="surface grid gap-2 rounded-2xl p-5">
              <h3 id="order-note" className="font-semibold">
                Your note
              </h3>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{order.note}</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
