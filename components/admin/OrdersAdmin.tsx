"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BanknoteIcon,
  CalendarIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  type LucideIcon,
  PackageIcon,
  SearchIcon,
  TruckIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { AdminError, EmptyState, LoadMore } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import { Thumb } from "@/components/admin/Thumb";
import { useAuth } from "@/redux/features/auth/useAuth";
import { OrderDetailsDrawer } from "@/components/admin/OrderDetails";
import {
  CustomerAvatar,
  ORDER_STATUS_META,
  OrderStatusBadge,
  PAYMENT_METHOD_LABEL,
  PaymentStatusBadge,
  timeAgo,
} from "@/components/admin/orders/order-ui";
import {
  useGetAdminOrderSummaryQuery,
  useListAdminOrdersInfiniteQuery,
  type AdminOrderFilters,
} from "@/redux/api/adminApi";
import type { AdminOrder, AdminOrderSummary } from "@/types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop-config";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readFilters(params: URLSearchParams): AdminOrderFilters {
  const status = params.get("status");
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  return {
    status: (ORDER_STATUSES as readonly string[]).includes(status ?? "") ? (status as OrderStatus) : undefined,
    q: params.get("q")?.trim() || undefined,
    from: DATE_RE.test(from) ? from : undefined,
    to: DATE_RE.test(to) ? to : undefined,
  };
}

const itemCount = (o: AdminOrder) => o.items.reduce((n, i) => n + i.quantity, 0);

/**
 * Order management: work-queue cards, status tabs with counts, search and
 * date filters (all mirrored in the URL so views can be bookmarked), a dense
 * table on desktop and cards on phones. Orders open in a side drawer.
 */
export function OrdersAdmin() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { can } = useAuth();
  const filters = readFilters(new URLSearchParams(searchParams.toString()));

  const [search, setSearch] = useState(filters.q ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  // Snapshot keeps the drawer open even if an update moves the order out of the current filter.
  const [snapshot, setSnapshot] = useState<AdminOrder | null>(null);

  function setParam(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Push the debounced search box into the URL (external system sync, not derived state).
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (debouncedSearch === current) return;
    const next = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, searchParams, router, pathname]);

  const query = useListAdminOrdersInfiniteQuery(filters);
  const summary = useGetAdminOrderSummaryQuery({ q: filters.q, from: filters.from, to: filters.to });
  const orders = query.data?.pages.flatMap((p) => p.items) ?? [];
  const selected = snapshot ? (orders.find((o) => o.id === snapshot.id && o.updatedAt >= snapshot.updatedAt) ?? snapshot) : null;
  const hasFilters = Boolean(filters.status || filters.q || filters.from || filters.to);
  const refreshing = query.isFetching && !query.isFetchingNextPage && !query.isLoading;

  return (
    <div className="grid gap-5">
      <AdminPageHeader
        title="Orders"
        description={
          can("orders:payments")
            ? "Confirm, ship and collect payment. Open an order for details, invoices and actions."
            : "Confirm and ship orders. Open an order for details, invoices and fulfilment."
        }
      />

      <WorkQueues summary={summary.data} active={filters.status} onPick={(status) => setParam({ status })} />

      <section aria-label="Orders" className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
        <StatusTabs
          counts={summary.data}
          active={filters.status}
          onChange={(status) => setParam({ status })}
        />

        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-zinc-50/60 px-3 py-2.5">
          <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
            <Input
              type="search"
              aria-label="Search orders"
              className="h-9 bg-white pl-9"
              placeholder="Search order number, customer, email or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 max-sm:w-full">
            <CalendarIcon className="size-4 shrink-0 text-zinc-400 max-sm:hidden" aria-hidden />
            <input
              type="date"
              aria-label="From date"
              value={filters.from ?? ""}
              max={filters.to}
              onChange={(e) => setParam({ from: e.target.value || undefined })}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm text-zinc-700 outline-none"
            />
            <span className="text-zinc-400" aria-hidden>
              –
            </span>
            <input
              type="date"
              aria-label="To date"
              value={filters.to ?? ""}
              min={filters.from}
              onChange={(e) => setParam({ to: e.target.value || undefined })}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm text-zinc-700 outline-none"
            />
          </div>
          {refreshing && <Spinner label="Updating results" className="text-zinc-400" />}
          {hasFilters && (
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setSearch("");
                router.replace(pathname, { scroll: false });
              }}
            >
              <XIcon aria-hidden /> Clear filters
            </Button>
          )}
        </div>

        {query.isLoading ? (
          <OrdersSkeleton />
        ) : query.isError ? (
          <div className="p-4">
            <AdminError error={query.error} onRetry={query.refetch} />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-4">
            <EmptyState title={hasFilters ? "No orders match these filters" : "No orders yet"}>
              {hasFilters ? "Try another status or widen the date range." : "Orders appear here as soon as customers check out."}
            </EmptyState>
          </div>
        ) : (
          <>
            <OrdersTable orders={orders} onOpen={setSnapshot} />
            <OrderCards orders={orders} onOpen={setSnapshot} />
          </>
        )}
      </section>

      <LoadMore
        hasNextPage={Boolean(query.hasNextPage)}
        isFetchingNextPage={query.isFetchingNextPage}
        onLoadMore={() => void query.fetchNextPage()}
      />

      {selected && <OrderDetailsDrawer order={selected} onUpdated={setSnapshot} onClose={() => setSnapshot(null)} />}
    </div>
  );
}

function WorkQueues({
  summary,
  active,
  onPick,
}: {
  summary: AdminOrderSummary | undefined;
  active: OrderStatus | undefined;
  onPick: (status: OrderStatus | undefined) => void;
}) {
  const queues: { status: OrderStatus; label: string; hint: string; icon: LucideIcon; tone: string }[] = [
    { status: "pending", label: "To confirm", hint: "New orders waiting for you", icon: ClipboardCheckIcon, tone: "bg-amber-50 text-amber-700" },
    { status: "confirmed", label: "To pack", hint: "Confirmed, not yet packed", icon: PackageIcon, tone: "bg-sky-50 text-sky-700" },
    { status: "shipped", label: "Out for delivery", hint: "With the courier", icon: TruckIcon, tone: "bg-blue-50 text-blue-700" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {queues.map((q) => {
        const Icon = q.icon;
        const isActive = active === q.status;
        return (
          <button
            key={q.status}
            type="button"
            onClick={() => onPick(isActive ? undefined : q.status)}
            aria-pressed={isActive}
            className={cn(
              "flex items-center gap-3 rounded-xl border bg-white p-3 text-left shadow-xs transition-colors sm:p-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              isActive ? "border-primary ring-1 ring-primary" : "border-zinc-200 hover:border-zinc-300",
            )}
          >
            <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-lg max-sm:hidden", q.tone)}>
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="grid min-w-0">
              <span className="text-sm text-zinc-500">{q.label}</span>
              {summary ? (
                <span className="text-lg font-semibold text-zinc-900 tabular-nums sm:text-2xl">{summary.counts[q.status]}</span>
              ) : (
                <Skeleton className="my-1 h-6 w-10" />
              )}
              <span className="truncate text-xs text-zinc-400 max-sm:hidden">{q.hint}</span>
            </span>
          </button>
        );
      })}
      <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-xs sm:p-4">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 max-sm:hidden">
          <BanknoteIcon className="size-5" aria-hidden />
        </span>
        <span className="grid min-w-0">
          <span className="text-sm text-zinc-500">Cash to collect</span>
          {summary ? (
            <span className="text-lg font-semibold text-zinc-900 tabular-nums sm:text-2xl">{formatMoney(summary.toCollect.amount)}</span>
          ) : (
            <Skeleton className="my-1 h-6 w-24" />
          )}
          <span className="truncate text-xs text-zinc-400 max-sm:hidden">
            {summary ? `${summary.toCollect.orders} shipped or delivered, unpaid` : " "}
          </span>
        </span>
      </div>
    </div>
  );
}

function StatusTabs({
  counts,
  active,
  onChange,
}: {
  counts: AdminOrderSummary | undefined;
  active: OrderStatus | undefined;
  onChange: (status: OrderStatus | undefined) => void;
}) {
  const tabs: { value: OrderStatus | undefined; label: string; count?: number }[] = [
    { value: undefined, label: "All", count: counts?.total },
    ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_META[s].label, count: counts?.counts[s] })),
  ];
  // Keep the selected tab in view: on phones the strip scrolls sideways.
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stripRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [active]);

  return (
    <div ref={stripRef} className="overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-zinc-200 px-2" role="group" aria-label="Filter by status">
      <div className="flex min-w-max gap-1">
        {tabs.map((t) => {
          const isActive = active === t.value;
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => onChange(t.value)}
              aria-pressed={isActive}
              className={cn(
                "relative inline-flex h-11 items-center gap-2 px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                isActive ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800",
              )}
            >
              {t.value && <span className={cn("size-1.5 rounded-full", ORDER_STATUS_META[t.value].dot)} aria-hidden />}
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-px text-[11px] tabular-nums",
                    isActive ? "bg-primary text-primary-foreground" : "bg-zinc-100 text-zinc-600",
                  )}
                >
                  {t.count}
                </span>
              )}
              {isActive && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ItemThumbs({ order }: { order: AdminOrder }) {
  const shown = order.items.slice(0, 3);
  const extra = order.items.length - shown.length;
  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-2">
        {shown.map((item) => (
          <Thumb key={item.variantId} src={item.image?.url} alt="" className="size-8 rounded-md border-2 border-white" />
        ))}
        {extra > 0 && (
          <span className="inline-flex size-8 items-center justify-center rounded-md border-2 border-white bg-zinc-100 text-[11px] font-medium text-zinc-600">
            +{extra}
          </span>
        )}
      </div>
      <span className="text-xs text-zinc-500 tabular-nums">
        {itemCount(order)} {itemCount(order) === 1 ? "item" : "items"}
      </span>
    </div>
  );
}

function OrdersTable({ orders, onOpen }: { orders: AdminOrder[]; onOpen: (o: AdminOrder) => void }) {
  return (
    <div className="hidden overflow-x-auto xl:block">
      <table className="w-full text-sm">
        <thead className="text-left text-[11px] tracking-wider text-zinc-500 uppercase">
          <tr className="border-b border-zinc-200">
            <th scope="col" className="px-4 py-2.5 font-semibold">Order</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Customer</th>
            <th scope="col" className="hidden px-4 py-2.5 font-semibold 2xl:table-cell">Items</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Payment</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
            <th scope="col" className="px-4 py-2.5 text-right font-semibold">Total</th>
            <th scope="col" className="w-10 px-2 py-2.5">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {orders.map((o) => (
            <tr
              key={o.id}
              onClick={() => onOpen(o)}
              className={cn("group cursor-pointer transition-colors hover:bg-zinc-50", o.status === "cancelled" && "text-zinc-500")}
            >
              <td className="px-4 py-3">
                {/* The real control (keyboard & screen readers); the row click is a mouse shortcut. */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(o);
                  }}
                  className="rounded font-mono text-[13px] font-semibold whitespace-nowrap text-zinc-900 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {o.orderNumber}
                  <span className="sr-only">, open order</span>
                </button>
                <p className="text-xs text-zinc-500" title={formatDate(o.createdAt)}>
                  {timeAgo(o.createdAt)}
                </p>
              </td>
              <td className="px-4 py-3">
                <div className="flex max-w-64 items-center gap-3">
                  <CustomerAvatar name={o.contact.name} seed={o.userId} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-900">{o.contact.name}</p>
                    <p className="truncate text-xs text-zinc-500">{o.contact.phone || o.contact.email}</p>
                  </div>
                </div>
              </td>
              <td className="hidden px-4 py-3 2xl:table-cell">
                <ItemThumbs order={o} />
              </td>
              <td className="px-4 py-3">
                <PaymentStatusBadge status={o.paymentStatus} />
                <p className="mt-1 text-xs text-zinc-500">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</p>
              </td>
              <td className="px-4 py-3">
                <OrderStatusBadge status={o.status} />
              </td>
              <td className={cn("px-4 py-3 text-right font-semibold tabular-nums", o.status === "cancelled" ? "line-through" : "text-zinc-900")}>
                {formatMoney(o.total)}
              </td>
              <td className="px-2 py-3 text-zinc-300 group-hover:text-zinc-500">
                <ChevronRightIcon className="size-4" aria-hidden />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderCards({ orders, onOpen }: { orders: AdminOrder[]; onOpen: (o: AdminOrder) => void }) {
  return (
    <ul className="divide-y divide-zinc-100 xl:hidden">
      {orders.map((o) => (
        <li key={o.id}>
          <button
            type="button"
            onClick={() => onOpen(o)}
            className="grid w-full gap-2.5 px-4 py-3 text-left hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-none"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="font-mono text-[13px] font-semibold text-zinc-900">{o.orderNumber}</span>
              <span className="font-semibold text-zinc-900 tabular-nums">{formatMoney(o.total)}</span>
            </span>
            <span className="flex items-center gap-2.5">
              <CustomerAvatar name={o.contact.name} seed={o.userId} className="size-7 text-[10px]" />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-700">{o.contact.name}</span>
              <span className="text-xs text-zinc-500">{timeAgo(o.createdAt)}</span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <OrderStatusBadge status={o.status} />
              <PaymentStatusBadge status={o.paymentStatus} />
              <span className="ml-auto text-xs text-zinc-500">
                {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function OrdersSkeleton() {
  return (
    <div className="divide-y divide-zinc-100" role="status" aria-label="Loading orders">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <div className="grid w-36 gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="size-9 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}
