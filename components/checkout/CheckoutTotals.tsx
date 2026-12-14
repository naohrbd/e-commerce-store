import { formatMoney } from "@/lib/format";
import { DELIVERY_METHODS } from "@/lib/shop-config";
import type { CartTotals } from "@/types";

/** Server-priced totals for the chosen delivery method (never computed here). */
export function CheckoutTotals({ totals }: { totals: CartTotals }) {
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted-foreground">
          Subtotal ({totals.itemCount} {totals.itemCount === 1 ? "item" : "items"})
        </dt>
        <dd className="tabular-nums">{formatMoney(totals.subtotal)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Promo discount</dt>
          <dd className="tabular-nums">−{formatMoney(totals.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-muted-foreground">{DELIVERY_METHODS[totals.deliveryMethod].label}</dt>
        <dd className="tabular-nums">{totals.deliveryFee === 0 ? "Free" : formatMoney(totals.deliveryFee)}</dd>
      </div>
      <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
        <dt className="font-semibold">Total to pay</dt>
        <dd className="text-2xl font-bold tabular-nums">{formatMoney(totals.total)}</dd>
      </div>
    </dl>
  );
}
