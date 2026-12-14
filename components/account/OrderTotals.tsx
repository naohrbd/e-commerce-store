import { formatMoney } from "@/lib/format";
import { DELIVERY_METHODS } from "@/lib/shop-config";
import type { Order } from "@/types";

/** Totals exactly as stored on the order by the server. */
export function OrderTotals({ order }: { order: Order }) {
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(order.subtotal)}</dd>
      </div>
      {order.discount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Discount{order.promo ? ` (${order.promo.code})` : ""}</dt>
          <dd className="tabular-nums">−{formatMoney(order.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">{DELIVERY_METHODS[order.deliveryMethod].label}</dt>
        <dd className="tabular-nums">{order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)}</dd>
      </div>
      <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="text-xl font-bold tabular-nums">{formatMoney(order.total)}</dd>
      </div>
    </dl>
  );
}
