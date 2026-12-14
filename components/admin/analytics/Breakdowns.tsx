import type { ReactNode } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { Panel } from "@/components/admin/ui";
import type { AnalyticsSummary } from "@/types";
import { regionLabel, C, count, flagEmoji, percent, regionNames } from "./chart-utils";
import { NoData } from "./parts";

interface Row {
  key: string;
  name: ReactNode;
  value: number;
  /** Secondary text after the value (e.g. "1,204 views" or "42%"). */
  detail?: string;
}

/**
 * Horizontal bar list (single series → one colour, slot 1). Every value is
 * printed beside its bar, so nothing is gated behind hover.
 */
export function BarList({ label, rows, unit }: { label: string; rows: Row[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-3" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.name}</span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="font-semibold text-zinc-900">{count.format(r.value)}</span>
              {unit && <span className="sr-only"> {unit}</span>}
              {r.detail && <span className="ml-2 text-xs text-zinc-500">{r.detail}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-100" aria-hidden>
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(r.value > 0 ? 1.5 : 0, (r.value / max) * 100)}%`, background: C.blue }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const views = (n: number) => `${count.format(n)} view${n === 1 ? "" : "s"}`;

export function CountryName({ code }: { code: string }) {
  const flag = flagEmoji(code);
  return (
    <>
      {flag && (
        <span aria-hidden className="mr-1.5">
          {flag}
        </span>
      )}
      {regionNames(code)}
    </>
  );
}

export function TopCountriesPanel({ rows }: { rows: AnalyticsSummary["countries"] }) {
  return (
    <Panel title="Top countries" description="Visitors by country">
      {rows.length === 0 ? (
        <NoData>No located visitors in this range.</NoData>
      ) : (
        <BarList
          label="Top countries by visitors"
          unit="visitors"
          rows={rows.slice(0, 10).map((c) => ({
            key: c.code,
            name: <CountryName code={c.code} />,
            value: c.visitors,
            detail: views(c.pageviews),
          }))}
        />
      )}
    </Panel>
  );
}

export function TopCitiesPanel({ rows }: { rows: AnalyticsSummary["cities"] }) {
  return (
    <Panel title="Top cities" description="Visitors by city (approximate)">
      {rows.length === 0 ? (
        <NoData>No city-level locations in this range.</NoData>
      ) : (
        <BarList
          label="Top cities by visitors"
          unit="visitors"
          rows={rows.slice(0, 10).map((c) => ({
            key: `${c.country}:${c.region ?? ""}:${c.city}`,
            name: (
              <>
                <span className="text-zinc-900">{c.city}</span>
                <span className="ml-1.5 text-xs text-zinc-500">
                  {[regionLabel(c.country, c.region, c.city), regionNames(c.country)].filter(Boolean).join(", ")}
                </span>
              </>
            ),
            value: c.visitors,
            detail: views(c.pageviews),
          }))}
        />
      )}
    </Panel>
  );
}

/** Only same-origin paths become links (the path is visitor-supplied data). */
const isSafePath = (p: string) => p.startsWith("/") && !p.startsWith("//");

export function TopPagesPanel({ rows }: { rows: AnalyticsSummary["pages"] }) {
  return (
    <Panel title="Top pages" description="Storefront pages by page views">
      {rows.length === 0 ? (
        <NoData>No page views in this range.</NoData>
      ) : (
        <BarList
          label="Top pages by page views"
          unit="page views"
          rows={rows.map((p) => ({
            key: p.path,
            name: isSafePath(p.path) ? (
              <a
                href={p.path}
                target="_blank"
                rel="noopener"
                className="inline-flex max-w-full items-center gap-1 font-mono text-[13px] text-zinc-800 hover:text-primary hover:underline max-lg:-my-1.5 max-lg:py-1.5"
              >
                <span className="truncate">{p.path}</span>
                <ExternalLinkIcon className="size-3 shrink-0 text-zinc-400" aria-hidden />
                <span className="sr-only">(opens storefront page in a new tab)</span>
              </a>
            ) : (
              <span className="font-mono text-[13px]">{p.path}</span>
            ),
            value: p.pageviews,
            detail: `${count.format(p.visitors)} visitor${p.visitors === 1 ? "" : "s"}`,
          }))}
        />
      )}
    </Panel>
  );
}

export function ReferrersPanel({ rows }: { rows: AnalyticsSummary["referrers"] }) {
  return (
    <Panel title="Referrers" description="External sites that sent visitors (direct visits not listed)">
      {rows.length === 0 ? (
        <NoData>No visits from other sites in this range.</NoData>
      ) : (
        <BarList
          label="Referrers by visitors"
          unit="visitors"
          rows={rows.map((r) => ({ key: r.host, name: r.host, value: r.visitors, detail: views(r.pageviews) }))}
        />
      )}
    </Panel>
  );
}

const DEVICE_LABEL: Record<string, string> = { mobile: "Mobile", tablet: "Tablet", desktop: "Desktop" };
const label = (v: string | null | undefined) => (v ? (DEVICE_LABEL[v] ?? v) : "Unknown");

/** Share list: visitors with their % of the total. */
export function SharePanel({ title, rows }: { title: string; rows: { name: string | null; visitors: number }[] }) {
  const total = rows.reduce((s, r) => s + r.visitors, 0);
  return (
    <Panel title={title} description="Share of visitors">
      {rows.length === 0 ? (
        <NoData>No data in this range.</NoData>
      ) : (
        <BarList
          label={`${title} by visitors`}
          unit="visitors"
          rows={rows.map((r, i) => ({
            key: `${r.name ?? "unknown"}-${i}`,
            name: label(r.name),
            value: r.visitors,
            detail: total ? percent(r.visitors / total) : undefined,
          }))}
        />
      )}
    </Panel>
  );
}
