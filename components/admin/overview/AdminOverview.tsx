"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  BoxIcon,
  ClipboardListIcon,
  ClockIcon,
  PackageXIcon,
  TruckIcon,
  WalletIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminError } from "@/components/admin/AdminStates";
import { VariantText } from "@/components/admin/VariantText";
import { AdminPageHeader, Panel, StatCard } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentStatusBadge, ORDER_STATUS_LABEL } from "@/components/account/StatusBadges";
import { useGetAdminOverviewQuery } from "@/redux/api/adminApi";
import { useAuth } from "@/redux/features/auth/useAuth";
import { ROLE_LABELS } from "@/lib/permissions";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop-config";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminOverview as Overview } from "@/types";

const focusRing = "outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

const BAR_COLOR: Record<OrderStatus, string> = {
  pending: "bg-amber-400",
  confirmed: "bg-sky-400",
  processing: "bg-indigo-400",
  shipped: "bg-primary",
  delivered: "bg-emerald-500",
  cancelled: "bg-zinc-300",
};

/** Admin → Overview: operational snapshot shared by every staff role. */
export function AdminOverview() {
  const { user, role, can } = useAuth();
  const { data, error, isLoading, isError, refetch } = useGetAdminOverviewQuery();
  const firstName = user?.name.split(/\s+/)[0] || "there";

  return (
    <div className="grid gap-6">
      <AdminPageHeader
        title="Overview"
        description={
          <>
            Welcome back, {firstName}.{role && <> You&apos;re signed in as {role === "admin" ? "an" : "a"} {ROLE_LABELS[role]}.</>}
          </>
        }
      />

      {isLoading ? (
        <OverviewSkeleton />
      ) : isError || !data ? (
        <AdminError error={error} onRetry={refetch} />
      ) : (
        <OverviewBody data={data} showFinance={can("finance:read")} />
      )}
    </div>
  );
}

function OverviewBody({ data, showFinance }: { data: Overview; showFinance: boolean }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <Link href="/admin/orders" className={cn("col-span-2 block rounded-xl sm:col-span-1", focusRing)}>
          <StatCard
            label="Orders to fulfil"
            value={data.toFulfil}
            icon={ClipboardListIcon}
            hint={
              <span className="inline-flex items-center gap-1 text-primary">
                View orders <ArrowRightIcon className="size-3" aria-hidden />
              </span>
            }
          />
        </Link>
        <StatCard label="Pending" value={data.ordersByStatus.pending} icon={ClockIcon} hint="Awaiting confirmation" />
        <StatCard label="Shipped" value={data.ordersByStatus.shipped} icon={TruckIcon} hint="On the way to customers" />
        <StatCard label="Active products" value={data.activeProducts} icon={BoxIcon} hint="Published in the store" />
        <StatCard
          label="Out-of-stock products"
          value={data.outOfStockProducts}
          icon={PackageXIcon}
          tone={data.outOfStockProducts > 0 ? "warning" : "default"}
          hint={data.outOfStockProducts > 0 ? "Restock or unpublish" : "All in stock"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          title="Recent orders"
          description="The latest orders placed in the store."
          bodyClassName="p-0"
          actions={
            <Link href="/admin/orders" className={cn("rounded-md text-sm font-medium text-primary hover:underline max-lg:-my-2 max-lg:py-2", focusRing)}>
              View all
            </Link>
          }
        >
          {data.recentOrders.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-zinc-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="stack-table w-full text-sm xl:min-w-[40rem]">
                <thead className="border-b border-zinc-100 text-left text-xs tracking-wide text-zinc-500 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-medium">Order</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Items</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Total</th>
                    <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-zinc-50">
                      <td className="px-5 py-2.5">
                        <Link
                          href={`/admin/orders?q=${encodeURIComponent(o.orderNumber)}`}
                          className={cn("rounded font-mono font-semibold text-zinc-900 hover:text-primary hover:underline max-xl:inline-block max-xl:py-1.5", focusRing)}
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td data-label="Date" className="px-3 py-2.5 whitespace-nowrap text-zinc-500">{formatDate(o.createdAt)}</td>
                      <td data-label="Items" className="px-3 py-2.5 text-right tabular-nums">{o.itemCount}</td>
                      <td data-label="Total" className="px-3 py-2.5 text-right font-medium tabular-nums">{formatMoney(o.total)}</td>
                      <td data-label="Status" className="px-5 py-2.5">
                        <div className="flex flex-wrap gap-1 max-xl:justify-end">
                          <OrderStatusBadge status={o.status} />
                          <PaymentStatusBadge status={o.paymentStatus} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="grid content-start gap-6">
          <OrdersByStatus counts={data.ordersByStatus} />
          {showFinance && (
            <Link
              href="/admin/finance"
              className={cn(
                "group flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs hover:border-zinc-300 hover:bg-zinc-50",
                focusRing,
              )}
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <WalletIcon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-zinc-900">Finance</span>
                <span className="block text-xs text-zinc-500">Revenue, payments, refunds and exports.</span>
              </span>
              <ArrowRightIcon className="size-4 text-zinc-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>

      <LowStock items={data.lowStock} />
    </>
  );
}

function OrdersByStatus({ counts }: { counts: Record<OrderStatus, number> }) {
  const max = Math.max(1, ...ORDER_STATUSES.map((s) => counts[s]));
  const total = ORDER_STATUSES.reduce((n, s) => n + counts[s], 0);
  return (
    <Panel title="Orders by status" description={`${total} order${total === 1 ? "" : "s"} in total`}>
      <ul className="grid gap-3">
        {ORDER_STATUSES.map((s) => (
          <li key={s} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-3 text-sm">
            <Link
              href={`/admin/orders?status=${s}`}
              className={cn("truncate rounded text-zinc-600 hover:text-zinc-900 hover:underline max-lg:py-2", focusRing)}
            >
              {ORDER_STATUS_LABEL[s]}
            </Link>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
              <div className={cn("h-full rounded-full", BAR_COLOR[s])} style={{ width: `${(counts[s] / max) * 100}%` }} />
            </div>
            <span className="text-right font-medium text-zinc-900 tabular-nums">{counts[s]}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function LowStock({ items }: { items: Overview["lowStock"] }) {
  return (
    <Panel title="Low stock" description="Active variants with 3 or fewer units left." bodyClassName="p-0">
      {items.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-zinc-500">Nothing is running low.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {items.map((v) => {
            return (
              <li key={`${v.productId}-${v.sku}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm hover:bg-zinc-50">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/products/${v.productId}`}
                    className={cn("rounded font-medium text-zinc-900 hover:text-primary hover:underline", focusRing)}
                  >
                    {v.name}
                  </Link>
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-500">
                    <span className="font-mono">{v.sku}</span>
                    {(v.color || v.size) && (
                      <>
                        <span aria-hidden>·</span>
                        <VariantText color={v.color} size={v.size} />
                      </>
                    )}
                  </p>
                </div>
                <Badge variant={v.stock === 0 ? "destructive" : "warning"}>{v.stock === 0 ? "Out of stock" : `${v.stock} left`}</Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-6" role="status" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <Skeleton className="h-4 w-32" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
        <div className="grid content-start gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
          <Skeleton className="h-4 w-32" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-3 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
