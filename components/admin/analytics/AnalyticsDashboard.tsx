"use client";

import { EyeIcon, FilesIcon, GlobeIcon, UsersIcon } from "lucide-react";
import { AdminPageHeader, Panel, StatCard, change } from "@/components/admin/ui";
import { AdminError, EmptyState } from "@/components/admin/AdminStates";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useGetAnalyticsSummaryQuery } from "@/redux/api/adminApi";
import type { AnalyticsSummary } from "@/types";
import { formatDay, rangeLength } from "@/components/admin/finance/date-range";
import { RangeControl } from "@/components/admin/finance/FinanceControls";
import { useUrlRange } from "./useUrlRange";
import { count } from "./chart-utils";
import { VisitorMap } from "./VisitorMap";
import { TrafficChart } from "./TrafficChart";
import { VisitHeatmap } from "./VisitHeatmap";
import { ReferrersPanel, SharePanel, TopCitiesPanel, TopCountriesPanel, TopPagesPanel } from "./Breakdowns";

/** Refresh the summary (and the "active now" pill) once a minute while the tab is focused. */
const POLL_MS = 60_000;

/** Visitor analytics for a shop-local date range; the range lives in the URL (same as Finance). */
export function AnalyticsDashboard() {
  const { range, today, setPreset, setCustom } = useUrlRange();

  const query = useGetAnalyticsSummaryQuery(
    { from: range.from, to: range.to },
    { pollingInterval: POLL_MS, skipPollingIfUnfocused: true },
  );
  const data = query.data;
  // Only a range change dims the dashboard; background polls refresh silently.
  const switching = query.isFetching && !query.currentData;
  const days = rangeLength(range.from, range.to);

  return (
    <div className="grid gap-6">
      <AdminPageHeader
        title="Analytics"
        description={
          <>
            Visitor locations and traffic for the storefront. Changes are compared with the previous{" "}
            {days === 1 ? "day" : `${count.format(days)} days`}.
            <span className="mt-1 block text-xs text-zinc-400">
              No IP addresses are stored; visitors are counted with an anonymous ID that resets daily. Locations come from the
              hosting network and are approximate (city level).
            </span>
          </>
        }
        actions={
          <>
            <RangeControl range={range} today={today} onPreset={setPreset} onCustom={setCustom} />
            <ActiveNow value={data?.activeNow} />
          </>
        }
      />

      <div className="-mt-3 flex items-center gap-2 text-xs text-zinc-500" aria-live="polite">
        <span>
          Showing {formatDay(range.from)}
          {range.from !== range.to && <> – {formatDay(range.to)}</>}
        </span>
        {switching && data && <Spinner label="Updating figures" className="size-3" />}
      </div>

      {query.isError && !data ? (
        <AdminError error={query.error} onRetry={query.refetch} />
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <div className={cn("grid gap-6 transition-opacity", switching && "opacity-60")} aria-busy={switching}>
          <Kpis data={data} />
          {data.kpis.pageviews === 0 ? <NoTraffic /> : <Report data={data} />}
        </div>
      )}
    </div>
  );
}

function ActiveNow({ value }: { value: number | undefined }) {
  return (
    <div
      className="flex h-9 items-center gap-2 self-end rounded-full border border-zinc-200 bg-white px-3 text-sm text-zinc-700"
      title="Distinct visitors in the last 5 minutes"
    >
      <span className="relative flex size-2" aria-hidden>
        {!!value && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />}
        <span className={cn("relative inline-flex size-2 rounded-full", value ? "bg-emerald-500" : "bg-zinc-300")} />
      </span>
      <span aria-live="polite" aria-atomic className="tabular-nums">
        {value === undefined ? "—" : count.format(value)} active now
        <span className="sr-only"> (visitors in the last 5 minutes)</span>
      </span>
    </div>
  );
}

function Kpis({ data }: { data: AnalyticsSummary }) {
  const k = data.kpis;
  const p = data.previous;
  return (
    <section aria-label="Key figures" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        label="Visitors"
        value={count.format(k.visitors)}
        icon={UsersIcon}
        delta={change(k.visitors, p.visitors)}
        hint="Unique per day, summed"
      />
      <StatCard
        label="Page views"
        value={count.format(k.pageviews)}
        icon={EyeIcon}
        delta={change(k.pageviews, p.pageviews)}
        hint="Storefront pages"
      />
      <StatCard
        label="Pages / visitor"
        value={k.pagesPerVisitor.toFixed(1)}
        icon={FilesIcon}
        delta={change(k.pagesPerVisitor, p.pagesPerVisitor)}
        hint="Page views ÷ visitors"
      />
      <StatCard
        label="Countries"
        value={count.format(k.countries)}
        icon={GlobeIcon}
        delta={change(k.countries, p.countries)}
        hint="With at least one visit"
      />
    </section>
  );
}

function Report({ data }: { data: AnalyticsSummary }) {
  return (
    <>
      <LocationSection />
      <Panel title="Traffic over time" description="Daily visitors and page views.">
        <TrafficChart daily={data.daily} from={data.range.from} to={data.range.to} />
      </Panel>
      <Panel title="When people visit" description="Page views by day of week and hour.">
        <VisitHeatmap cells={data.heatmap} />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <TopPagesPanel rows={data.pages} />
        <ReferrersPanel rows={data.referrers} />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <SharePanel title="Devices" rows={data.devices.map((d) => ({ name: d.device, visitors: d.visitors }))} />
        <SharePanel title="Browsers" rows={data.browsers.map((d) => ({ name: d.browser, visitors: d.visitors }))} />
        <SharePanel title="Operating systems" rows={data.os.map((d) => ({ name: d.os, visitors: d.visitors }))} />
      </div>
    </>
  );
}

function NoTraffic() {
  return (
    <EmptyState title="No visits in this range yet">
      <p className="mx-auto max-w-md">
        Data appears here as shoppers browse the storefront — tracking runs on storefront pages only, not the admin.
      </p>
      <p className="mx-auto mt-2 max-w-md">
        For a preview, run <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs text-zinc-800">pnpm seed-analytics</code> to
        add demo data (remove it with{" "}
        <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs text-zinc-800">pnpm seed-analytics -- --clear</code>).
      </p>
    </EmptyState>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6" role="status" aria-label="Loading analytics">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-7 w-32" />
            <Skeleton className="mt-2 h-3 w-40" />
          </div>
        ))}
      </div>
      <Skeleton className="h-[28rem] rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** Presets offered for the location panel's own range. */
const LOCATION_PRESETS = ["7d", "15d", "1m", "1y"] as const;

/**
 * "Visitors by location" with its own date range (independent of the page
 * range, kept in the URL as locRange / locFrom / locTo). Drives the map and
 * the Top countries / Top cities lists below it.
 */
function LocationSection() {
  const { range, today, setPreset, setCustom } = useUrlRange({
    prefix: "loc",
    presets: LOCATION_PRESETS,
    defaultPreset: "1m",
  });
  const query = useGetAnalyticsSummaryQuery({ from: range.from, to: range.to });
  const data = query.currentData ?? query.data;
  const switching = query.isFetching && !query.currentData;

  return (
    <>
      <Panel
        title="Visitors by location"
        description={
          <>
            Countries shaded by visitors; circles mark cities.{" "}
            <span className="text-zinc-400">
              {formatDay(range.from)} – {formatDay(range.to)}
            </span>
          </>
        }
        actions={
          <RangeControl
            range={range}
            today={today}
            onPreset={setPreset}
            onCustom={setCustom}
            presets={LOCATION_PRESETS}
            label="Location date range"
          />
        }
      >
        <div aria-busy={switching} className={switching ? "opacity-60 transition-opacity" : "transition-opacity"}>
          {query.isError && !data ? (
            <AdminError error={query.error} onRetry={query.refetch} />
          ) : !data ? (
            <Skeleton className="h-80 w-full rounded-xl" />
          ) : (
            <VisitorMap countries={data.countries} cities={data.cities} unknownLocation={data.unknownLocation} />
          )}
        </div>
      </Panel>
      {data && (
        <div className={`grid gap-6 lg:grid-cols-2 ${switching ? "opacity-60" : ""}`}>
          <TopCountriesPanel rows={data.countries} />
          <TopCitiesPanel rows={data.cities} />
        </div>
      )}
    </>
  );
}
