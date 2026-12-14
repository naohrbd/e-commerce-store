import { formatMoney } from "@/lib/format";
import type { CartTotals as Totals } from "@/types";

/** Renders server-computed totals. Never compute money on the client. */
export function CartTotals({ totals, showDelivery = true }: { totals: Totals; showDelivery?: boolean }) {
  const remaining = totals.freeShippingThreshold - (totals.subtotal - totals.discount);
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted-foreground">Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(totals.subtotal)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Discount</dt>
          <dd className="tabular-nums">−{formatMoney(totals.discount)}</dd>
        </div>
      )}
      {showDelivery && (
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Delivery (estimated)</dt>
          <dd className="tabular-nums">{totals.deliveryFee === 0 ? "Free" : formatMoney(totals.deliveryFee)}</dd>
        </div>
      )}
      {showDelivery && totals.deliveryMethod === "standard" && remaining > 0 && totals.itemCount > 0 && (
        <p className="text-xs text-muted-foreground">Add {formatMoney(remaining)} more for free standard delivery.</p>
      )}
      <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="text-xl font-bold tabular-nums">{formatMoney(totals.total)}</dd>
      </div>
    </dl>
  );
}
