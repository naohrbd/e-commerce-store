"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DownloadIcon, SearchIcon, XIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/ui";
import { AdminError, EmptyState, LoadMore } from "@/components/admin/AdminStates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListLedgerInfiniteQuery, type LedgerFilters } from "@/redux/api/adminApi";
import type { LedgerPage } from "@/types";
import { addDays, formatDay, isValidDay, shopToday, validateRange } from "./date-range";
import { useCsvExport } from "./useCsvExport";

const count = new Intl.NumberFormat("en-BD");

const TYPES = [
  { value: undefined, label: "All" },
  { value: "payment", label: "Payments" },
  { value: "refund", label: "Refunds" },
] as const;

function readFilters(params: URLSearchParams): LedgerFilters {
  const type = params.get("type");
  const from = params.get("from");
  const to = params.get("to");
  return {
    type: type === "payment" || type === "refund" ? type : undefined,
    from: isValidDay(from) ? from : undefined,
    to: isValidDay(to) ? to : undefined,
    q: params.get("q")?.trim() || undefined,
  };
}

/** Range the CSV export uses: the chosen dates, filling gaps so it always spans ≤ 30 days by default. */
function exportRange(f: LedgerFilters, today: string) {
  const to = f.to ?? today;
  const from = f.from ?? addDays(to, -29);
  return { from, to, defaulted: !f.from && !f.to };
}

/** Read-only payments/refunds ledger with URL-synced filters. */
export function TransactionsLedger() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = readFilters(new URLSearchParams(searchParams.toString()));
  const today = shopToday();

  const [search, setSearch] = useState(filters.q ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);

  function setParam(updates: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Push the debounced search box into the URL (syncing an external system, not deriving state).
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (debouncedSearch === current) return;
    const next = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, searchParams, router, pathname]);

  const query = useListLedgerInfiniteQuery(filters);
  const pages = query.data?.pages ?? [];
  const entries = pages.flatMap((p) => p.items);
  const totals = pages[0]?.totals;
  const hasFilters = Boolean(filters.type || filters.from || filters.to || filters.q);

  const csv = useCsvExport();
  const ex = exportRange(filters, today);
  const exportError = validateRange(ex.from, ex.to);

  return (
    <div className="grid gap-6">
      <AdminPageHeader
        title="Transactions"
        description="Every payment received and refund issued. Rows are written automatically when an order's payment status changes and can't be edited."
        actions={
          <div className="grid gap-1 max-sm:w-full sm:justify-items-end">
            <Button
              variant="outline"
              size="lg"
              className="h-9 bg-white"
              disabled={csv.pending !== null || exportError !== null}
              aria-describedby="ledger-export-hint"
              onClick={() => csv.run("transactions", ex.from, ex.to)}
            >
              {csv.pending ? <Spinner label="Exporting transactions" className="size-3.5" /> : <DownloadIcon aria-hidden />}
              Export CSV
            </Button>
            <p id="ledger-export-hint" className="text-xs text-zinc-500">
              {exportError
                ? exportError
                : ex.defaulted
                  ? "No dates chosen — exports the last 30 days"
                  : `All payments and refunds, ${formatDay(ex.from)} – ${formatDay(ex.to)}`}
            </p>
            <p className="sr-only" role="status" aria-live="polite">
              {csv.status}
            </p>
          </div>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
        <div className="grid gap-1">
          <span id="ledger-type-label" className="text-xs font-medium text-zinc-500">
            Type
          </span>
          <div role="group" aria-labelledby="ledger-type-label" className="inline-flex h-10 rounded-lg bg-zinc-100 p-0.5 lg:h-9">
            {TYPES.map((t) => {
              const selected = filters.type === t.value;
              return (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setParam({ type: t.value })}
                  className={cn(
                    "rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected ? "bg-white text-zinc-900 shadow-xs" : "text-zinc-600 hover:text-zinc-900",
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ledger-from" className="text-xs text-zinc-500">
            From
          </Label>
          <Input
            id="ledger-from"
            type="date"
            className="h-9 w-full sm:w-40"
            value={filters.from ?? ""}
            max={filters.to ?? today}
            onChange={(e) => setParam({ from: e.target.value || undefined })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ledger-to" className="text-xs text-zinc-500">
            To
          </Label>
          <Input
            id="ledger-to"
            type="date"
            className="h-9 w-full sm:w-40"
            value={filters.to ?? ""}
            min={filters.from}
            max={today}
            onChange={(e) => setParam({ to: e.target.value || undefined })}
          />
        </div>
        <div className="grid w-full gap-1 sm:w-auto sm:min-w-56 sm:flex-1">
          <Label htmlFor="ledger-search" className="text-xs text-zinc-500">
            Search
          </Label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
            <Input
              id="ledger-search"
              type="search"
              className="h-9 pl-9"
              placeholder="Order number or reference"
              maxLength={40}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="flex h-9 items-center gap-2">
          {query.isFetching && !query.isFetchingNextPage && <Spinner label="Updating results" className="text-zinc-400" />}
          {hasFilters && (
            <Button
              variant="ghost"
              size="lg"
              className="h-9"
              onClick={() => {
                setSearch("");
                router.replace(pathname, { scroll: false });
              }}
            >
              <XIcon aria-hidden /> Clear
            </Button>
          )}
        </div>
      </div>

      {query.isError && !query.data ? (
        <AdminError error={query.error} onRetry={query.refetch} />
      ) : query.isLoading || !totals ? (
        <LedgerSkeleton />
      ) : (
        <>
          <Totals totals={totals} />
          {entries.length === 0 ? (
            <EmptyState title={hasFilters ? "No matching transactions" : "No transactions yet"}>
              {hasFilters
                ? "Try a different type, date range or search."
                : "Rows appear here when an order is marked paid or refunded."}
            </EmptyState>
          ) : (
            <div className="grid gap-3">
              <LedgerTable entries={entries} />
              <LoadMore
                hasNextPage={query.hasNextPage}
                isFetchingNextPage={query.isFetchingNextPage}
                onLoadMore={() => query.fetchNextPage()}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Totals({ totals }: { totals: LedgerPage["totals"] }) {
  const items = [
    { label: "Payments", value: formatMoney(totals.payments) },
    { label: "Refunds", value: totals.refunds ? `−${formatMoney(totals.refunds)}` : formatMoney(0), negative: totals.refunds > 0 },
    { label: "Net", value: (totals.net < 0 ? "−" : "") + formatMoney(Math.abs(totals.net)), negative: totals.net < 0 },
    { label: "Transactions", value: count.format(totals.count) },
  ];
  return (
    <dl
      aria-label="Totals for the current filter"
      aria-live="polite"
      className="grid grid-cols-2 divide-zinc-100 rounded-xl border border-zinc-200 bg-white shadow-xs sm:grid-cols-4 sm:divide-x"
    >
      {items.map((i) => (
        <div key={i.label} className="px-4 py-3 sm:px-5">
          <dt className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{i.label}</dt>
          <dd className={cn("mt-0.5 text-lg font-semibold tabular-nums", i.negative ? "text-red-600" : "text-zinc-900")}>
            {i.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const th = "px-4 py-2.5 font-medium whitespace-nowrap";

function LedgerTable({ entries }: { entries: LedgerPage["items"] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs">
      <table className="stack-table w-full text-sm">
        <caption className="sr-only">Transactions, newest first</caption>
        <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs tracking-wide text-zinc-500 uppercase">
          <tr>
            <th scope="col" className={th}>Date</th>
            <th scope="col" className={th}>Type</th>
            <th scope="col" className={th}>Order</th>
            <th scope="col" className={th}>Method</th>
            <th scope="col" className={th}>Reference</th>
            <th scope="col" className={th}>Recorded by</th>
            <th scope="col" className={th}>Note</th>
            <th scope="col" className={`${th} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {entries.map((t) => {
            const refund = t.type === "refund";
            return (
              <tr key={t.id} className="hover:bg-zinc-50">
                <td data-label="Date" className="px-4 py-2.5 whitespace-nowrap text-zinc-600">{formatDate(t.createdAt)}</td>
                <td data-label="Type" className="px-4 py-2.5">
                  <Badge variant={refund ? "destructive" : "success"}>{refund ? "Refund" : "Payment"}</Badge>
                </td>
                <td data-label="Order" className="px-4 py-2.5 whitespace-nowrap">
                  <Link
                    href={`/admin/orders?q=${encodeURIComponent(t.orderNumber)}`}
                    className="font-mono text-xs font-medium text-zinc-900 hover:text-primary hover:underline max-xl:-my-1 max-xl:py-1.5"
                  >
                    {t.orderNumber}
                  </Link>
                </td>
                <td data-label="Method" className="px-4 py-2.5 whitespace-nowrap text-zinc-600">{t.method === "cod" ? "COD" : t.method === "gateway" ? "Gateway" : t.method}</td>
                <td data-label="Reference" className="max-w-48 truncate px-4 py-2.5 font-mono text-xs text-zinc-600" title={t.reference ?? undefined}>
                  {t.reference ?? <span className="text-zinc-400">—</span>}
                </td>
                <td data-label="Recorded by" className="px-4 py-2.5 whitespace-nowrap text-zinc-600">
                  {t.createdBy?.name ?? <span className="text-zinc-500 italic">Payment gateway</span>}
                </td>
                <td data-label="Note" className="max-w-64 truncate px-4 py-2.5 text-zinc-600" title={t.note ?? undefined}>
                  {t.note ?? <span className="text-zinc-400">—</span>}
                </td>
                <td
                  data-label="Amount"
                  className={cn(
                    "px-4 py-2.5 text-right font-medium whitespace-nowrap tabular-nums",
                    refund ? "text-red-600" : "text-zinc-900",
                  )}
                >
                  {refund || t.amount < 0 ? "−" : "+"}
                  {formatMoney(Math.abs(t.amount))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LedgerSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading transactions">
      <Skeleton className="h-18 rounded-xl" />
      <div className="grid gap-px overflow-hidden rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="my-1.5 h-6" />
        ))}
      </div>
    </div>
  );
}
