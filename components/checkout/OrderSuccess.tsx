"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BanknoteIcon, CheckCircle2Icon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressBlock } from "@/components/account/AddressBlock";
import { OrderItemsList } from "@/components/account/OrderItemsList";
import { OrderTotals } from "@/components/account/OrderTotals";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/account/StatusBadges";
import { useGetOrderQuery } from "@/redux/api/ordersApi";
import { apiErrorCode } from "@/redux/api/baseApi";
import { DELIVERY_METHODS } from "@/lib/shop-config";
import { formatDate } from "@/lib/format";

const OBJECT_ID = /^[a-f\d]{24}$/i;

/**
 * Confirmation page. It reports what the server stored — for COD that means
 * "pay on arrival"; we never claim an online payment succeeded from here.
 */
export function OrderSuccess() {
  const raw = useSearchParams().get("order");
  const id = raw && OBJECT_ID.test(raw) ? raw : null;
  const { data: order, isLoading, isError, error, refetch } = useGetOrderQuery(id ?? "", { skip: !id });

  if (!id || (isError && apiErrorCode(error) === "not_found")) {
    return (
      <div className="surface mx-auto grid max-w-md gap-3 rounded-2xl p-8 text-center">
        <h1 className="text-xl font-semibold">Order not found</h1>
        <p className="text-sm text-muted-foreground">We couldn&apos;t find that order. You can see all your orders in your account.</p>
        <Link href="/profile/orders" className={buttonVariants({ variant: "outline", size: "lg" })}>
          View my orders
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-3xl gap-4" aria-busy>
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div role="alert" className="surface mx-auto grid max-w-md gap-3 rounded-2xl p-8 text-center">
        <p className="font-medium">Your order was received, but we couldn&apos;t load its details right now.</p>
        <button type="button" onClick={() => refetch()} className={buttonVariants({ variant: "outline" })}>
          Try again
        </button>
      </div>
    );
  }

  const isCod = order.paymentMethod === "cod";

  return (
    <div className="mx-auto grid max-w-3xl gap-6 pb-12">
      <section className="glass grid justify-items-center gap-3 rounded-2xl p-8 text-center">
        <CheckCircle2Icon className="size-12 text-success" aria-hidden />
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Thank you, your order is placed!</h1>
        <p className="text-muted-foreground">
          Order <span className="font-semibold text-foreground">#{order.orderNumber}</span> · {formatDate(order.createdAt)}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
        <p className="text-sm text-muted-foreground">You can follow its progress any time from your orders page.</p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="success-ship" className="surface grid content-start gap-3 rounded-2xl p-5">
          <h2 id="success-ship" className="font-semibold">
            Shipping to
          </h2>
          <AddressBlock address={order.shippingAddress} />
          <p className="text-sm text-muted-foreground">
            {DELIVERY_METHODS[order.deliveryMethod].label} · {DELIVERY_METHODS[order.deliveryMethod].eta}
          </p>
        </section>
        <section aria-labelledby="success-pay" className="surface grid content-start gap-3 rounded-2xl p-5">
          <h2 id="success-pay" className="font-semibold">
            Payment
          </h2>
          {isCod ? (
            <p className="flex gap-2 text-sm">
              <BanknoteIcon className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="font-medium">Cash on Delivery.</span> Pay when your order arrives — please have the exact
                amount ready if you can.
              </span>
            </p>
          ) : (
            <p className="text-sm">Payment method: {order.paymentMethod}</p>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Payment status:</span>
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </section>
      </div>

      <section aria-labelledby="success-items" className="surface grid gap-4 rounded-2xl p-5">
        <h2 id="success-items" className="font-semibold">
          Items
        </h2>
        <OrderItemsList items={order.items} linkToProduct />
        <OrderTotals order={order} />
      </section>

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Link href={`/profile/orders/${order.id}`} className={buttonVariants({ size: "lg" })}>
          View order
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
