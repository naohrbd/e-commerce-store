import Link from "next/link";
import type { ReactNode } from "react";
import { PaymentStatusBadge } from "@/components/account/StatusBadges";
import { Panel } from "@/components/admin/ui";
import { formatMoney } from "@/lib/format";
import type { FinanceSummary } from "@/types";

const count = new Intl.NumberFormat("en-BD");
/** Single-series bars → one colour (categorical slot 1) for every row. */
const BAR = "#2a78d6";

const METHOD_LABEL: Record<string, string> = { cod: "Cash on delivery", gateway: "Online payment" };
export const methodLabel = (m: string) => METHOD_LABEL[m] ?? m;

function NoData({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-zinc-500">{children}</p>;
}

/**
 * Horizontal bar list. Every value is printed as text beside its bar, so the
 * bar is a visual aid only and nothing is gated behind hover.
 */
function BarList({
  label,
  rows,
}: {
  label: string;
  rows: { key: string; name: ReactNode; amount: number; detail: string }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <ul className="grid gap-3" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.name}</span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="font-semibold text-zinc-900">{formatMoney(r.amount)}</span>
              <span className="ml-2 text-xs text-zinc-500">{r.detail}</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-100" aria-hidden>
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(r.amount > 0 ? 1.5 : 0, (r.amount / max) * 100)}%`, background: BAR }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const orders = (n: number) => `${count.format(n)} order${n === 1 ? "" : "s"}`;

export function PaymentStatusPanel({ rows }: { rows: FinanceSummary["byPaymentStatus"] }) {
  return (
    <Panel title="Payment status" description="Orders placed in the range, by current payment status">
      {rows.length === 0 ? (
        <NoData>No orders in this range.</NoData>
      ) : (
        <BarList
          label="Order value by payment status"
          rows={[...rows]
            .sort((a, b) => b.amount - a.amount)
            .map((r) => ({ key: r.status, name: <PaymentStatusBadge status={r.status} />, amount: r.amount, detail: orders(r.orders) }))}
        />
      )}
    </Panel>
  );
}

export function PaymentMethodPanel({ rows }: { rows: FinanceSummary["byPaymentMethod"] }) {
  return (
    <Panel title="Payment method" description="Order value by how customers chose to pay">
      {rows.length === 0 ? (
        <NoData>No orders in this range.</NoData>
      ) : (
        <BarList
          label="Order value by payment method"
          rows={rows.map((r) => ({
            key: r.method,
            name: <span className="text-zinc-700">{methodLabel(r.method)}</span>,
            amount: r.amount,
            detail: orders(r.orders),
          }))}
        />
      )}
    </Panel>
  );
}

const th = "px-5 py-2 font-medium";

export function TopProductsPanel({ rows }: { rows: FinanceSummary["topProducts"] }) {
  return (
    <Panel title="Top products" description="By revenue (line totals) in the range" bodyClassName="p-0">
      {rows.length === 0 ? (
        <NoData>No products sold in this range.</NoData>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <thead className="text-left text-xs tracking-wide text-zinc-500 uppercase">
              <tr className="border-b border-zinc-100">
                <th scope="col" className={th}>Product</th>
                <th scope="col" className={`${th} w-16 text-right sm:w-20`}>Units</th>
                <th scope="col" className={`${th} w-28 text-right sm:w-32`}>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((p) => (
                <tr key={p.productId} className="hover:bg-zinc-50">
                  <td className="px-3 py-2.5 sm:px-5">
                    <Link
                      href={`/admin/products/${p.productId}`}
                      className="block truncate font-medium text-zinc-900 hover:text-primary hover:underline max-lg:-my-2 max-lg:py-2"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right sm:px-5 tabular-nums">{count.format(p.units)}</td>
                  <td className="px-3 py-2.5 text-right sm:px-5 font-medium tabular-nums">{formatMoney(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function PromotionsPanel({ rows }: { rows: FinanceSummary["promotions"] }) {
  return (
    <Panel title="Promotions cost" description="Discounts given per promo code in the range" bodyClassName="p-0">
      {rows.length === 0 ? (
        <NoData>No promo codes were used in this range.</NoData>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <thead className="text-left text-xs tracking-wide text-zinc-500 uppercase">
              <tr className="border-b border-zinc-100">
                <th scope="col" className={th}>Code</th>
                <th scope="col" className={`${th} w-16 text-right sm:w-20`}>Orders</th>
                <th scope="col" className={`${th} w-28 text-right sm:w-32`}>Discount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((p) => (
                <tr key={p.code} className="hover:bg-zinc-50">
                  <td className="truncate px-3 py-2.5 font-mono text-xs font-medium text-zinc-900 sm:px-5">{p.code}</td>
                  <td className="px-3 py-2.5 text-right sm:px-5 tabular-nums">{count.format(p.orders)}</td>
                  <td className="px-3 py-2.5 text-right sm:px-5 font-medium tabular-nums">{formatMoney(p.discount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
