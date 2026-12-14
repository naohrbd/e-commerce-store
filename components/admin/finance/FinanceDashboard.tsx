"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BadgePercentIcon,
  BanknoteIcon,
  CircleAlertIcon,
  HandCoinsIcon,
  ReceiptIcon,
  ShoppingBagIcon,
  TruckIcon,
  Undo2Icon,
  WalletIcon,
} from "lucide-react";
import { AdminPageHeader, Panel, StatCard, change } from "@/components/admin/ui";
import { AdminError } from "@/components/admin/AdminStates";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGetFinanceSummaryQuery } from "@/redux/api/adminApi";
import type { FinanceSummary } from "@/types";
import { rangeFromParams, shopToday, formatDay, rangeLength, type DayRange, type RangePreset } from "./date-range";
import { ExportMenu, RangeControl } from "./FinanceControls";
import { RevenueChart } from "./RevenueChart";
import { PaymentMethodPanel, PaymentStatusPanel, PromotionsPanel, TopProductsPanel } from "./Breakdowns";
import { useCsvExport } from "./useCsvExport";

const count = new Intl.NumberFormat("en-BD");

/** Finance overview for a shop-local date range; the range lives in the URL. */
export function FinanceDashboard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = shopToday();
  const range = rangeFromParams(new URLSearchParams(searchParams.toString()), today);

  function replaceParams(update: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    update(next);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }
  const setPreset = (preset: RangePreset) =>
    replaceParams((p) => {
      p.delete("from");
      p.delete("to");
      if (preset === "30d") p.delete("range");
      else p.set("range", preset);
    });
  const setCustom = ({ from, to }: DayRange) =>
    replaceParams((p) => {
      p.delete("range");
      p.set("from", from);
      p.set("to", to);
    });

  const query = useGetFinanceSummaryQuery({ from: range.from, to: range.to });
  const csv = useCsvExport();
  const data = query.data;
  const days = rangeLength(range.from, range.to);

  return (
    <div className="grid gap-6">
      <AdminPageHeader
        title="Finance"
        description={
          <>
            All figures are in BDT. Days follow shop-local time (Asia/Dhaka). Changes are compared with the previous{" "}
            {days === 1 ? "day" : `${count.format(days)} days`}.
          </>
        }
        actions={
          <>
            <RangeControl range={range} today={today} onPreset={setPreset} onCustom={setCustom} />
            <div className="self-end">
              <ExportMenu pending={csv.pending} status={csv.status} onExport={(kind) => csv.run(kind, range.from, range.to)} />
            </div>
          </>
        }
      />

      <div className="-mt-3 flex items-center gap-2 text-xs text-zinc-500" aria-live="polite">
        <span>
          Showing {formatDay(range.from)}
          {range.from !== range.to && <> – {formatDay(range.to)}</>}
        </span>
        {query.isFetching && data && <Spinner label="Updating figures" className="size-3" />}
      </div>

      {query.isError && !data ? (
        <AdminError error={query.error} onRetry={query.refetch} />
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        // Refetch keeps the frame: hold the previous render, dimmed, instead of flashing skeletons.
        <div className={cn("grid gap-6 transition-opacity", query.isFetching && "opacity-60")} aria-busy={query.isFetching}>
          <Kpis data={data} />
          <Receivables outstanding={data.outstanding} />
          <Panel
            title="Revenue over time"
            description="Gross sales are orders placed each day (excl. cancelled); collected is payments received that day."
          >
            <RevenueChart daily={data.daily} from={data.range.from} to={data.range.to} />
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <PaymentStatusPanel rows={data.byPaymentStatus} />
            <PaymentMethodPanel rows={data.byPaymentMethod} />
            <TopProductsPanel rows={data.topProducts} />
            <PromotionsPanel rows={data.promotions} />
          </div>
        </div>
      )}
    </div>
  );
}

function Kpis({ data }: { data: FinanceSummary }) {
  const k = data.kpis;
  const p = data.previous;
  return (
    <section aria-label="Key figures" className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Gross sales"
          value={formatMoney(k.grossSales)}
          icon={BanknoteIcon}
          delta={change(k.grossSales, p.grossSales)}
          hint="Order value, excl. cancelled"
        />
        <StatCard
          label="Orders"
          value={count.format(k.orders)}
          icon={ShoppingBagIcon}
          delta={change(k.orders, p.orders)}
          hint={k.cancelledOrders ? `${count.format(k.cancelledOrders)} cancelled not counted` : "Excl. cancelled"}
        />
        <StatCard
          label="Average order value"
          value={formatMoney(k.averageOrderValue)}
          icon={ReceiptIcon}
          delta={change(k.averageOrderValue, p.averageOrderValue)}
          hint="Gross sales ÷ orders"
        />
        <StatCard
          label="Net collected"
          value={formatMoney(k.netCollected)}
          icon={WalletIcon}
          delta={change(k.netCollected, p.netCollected)}
          hint="Collected − refunded"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Collected"
          value={formatMoney(k.collected)}
          icon={HandCoinsIcon}
          delta={change(k.collected, p.collected)}
          hint="Payments received"
        />
        <StatCard
          label="Refunded"
          value={formatMoney(k.refunded)}
          icon={Undo2Icon}
          delta={change(k.refunded, p.refunded)}
          invertDelta
          hint="Money returned to customers"
        />
        <StatCard
          label="Discounts given"
          value={formatMoney(k.discounts)}
          icon={BadgePercentIcon}
          delta={change(k.discounts, p.discounts)}
          invertDelta
          hint="Promo codes on orders"
        />
        <StatCard
          label="Delivery fees"
          value={formatMoney(k.deliveryFees)}
          icon={TruckIcon}
          delta={change(k.deliveryFees, p.deliveryFees)}
          hint="Charged to customers"
        />
      </div>
    </section>
  );
}

function Receivables({ outstanding: o }: { outstanding: FinanceSummary["outstanding"] }) {
  const orders = (n: number) => `${count.format(n)} order${n === 1 ? "" : "s"}`;
  return (
    <Panel
      title="Receivables"
      description="Right now, across all dates — not limited to the selected range."
      actions={
        <Link href="/admin/orders" className="text-sm font-medium text-primary hover:underline max-lg:-my-2 max-lg:py-2">
          Go to orders
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          tone={o.codToCollect > 0 ? "warning" : "default"}
          label="Cash on delivery to collect"
          value={formatMoney(o.codToCollect)}
          icon={BanknoteIcon}
          hint={
            o.codOrders
              ? `${orders(o.codOrders)} awaiting payment — filter Orders by payment status to follow up`
              : "Nothing outstanding"
          }
        />
        <StatCard
          tone={o.failedPayments > 0 ? "danger" : "default"}
          label="Failed payments"
          value={formatMoney(o.failedPayments)}
          icon={CircleAlertIcon}
          hint={o.failedOrders ? `${orders(o.failedOrders)} need a retry or contact` : "None"}
        />
      </div>
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6" role="status" aria-label="Loading finance figures">
      {[0, 1].map((row) => (
        <div key={row} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-7 w-32" />
              <Skeleton className="mt-2 h-3 w-40" />
            </div>
          ))}
        </div>
      ))}
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
