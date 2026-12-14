"use client";

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BarChart3Icon } from "lucide-react";
import type { AnalyticsSummary } from "@/types";
import { formatDay, formatLongDay, formatShortDay } from "@/components/admin/finance/date-range";
import { barPath, C, compact, count, niceTicks, useWidth } from "./chart-utils";
import { TooltipCard, TooltipRow, ViewToggle } from "./parts";

type Day = AnalyticsSummary["daily"][number];

const HEIGHT = 260;
const M = { top: 12, right: 12, bottom: 28, left: 44 };

/**
 * Daily page views (bars, slot 1 blue) and visitors (line, slot 2 orange).
 * Both are counts on ONE shared axis — never a second y-scale.
 * Same visual approach as the finance RevenueChart.
 */
export function TrafficChart({ daily, from, to }: { daily: Day[]; from: string; to: string }) {
  const id = useId();
  const [showTable, setShowTable] = useState(false);
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const n = daily.length;
  const maxValue = Math.max(0, ...daily.map((d) => Math.max(d.pageviews, d.visitors)));
  const ticks = useMemo(() => niceTicks(maxValue), [maxValue]);
  const yMax = ticks.at(-1)!;

  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const band = n ? innerW / n : 0;
  const gap = band >= 6 ? Math.max(2, band * 0.3) : band >= 2 ? 1 : 0;
  const barW = Math.max(0.5, Math.min(24, band - gap));
  const x = (i: number) => M.left + i * band + band / 2;
  const y = (v: number) => M.top + innerH - (yMax ? (v / yMax) * innerH : 0);

  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(innerW / 72))));
  const showMarkers = n <= 31;
  const linePath = daily.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.visitors).toFixed(1)}`).join("");

  const totals = daily.reduce((a, d) => ({ pv: a.pv + d.pageviews, vis: a.vis + d.visitors }), { pv: 0, vis: 0 });
  const peak = daily.reduce<Day | null>((best, d) => (!best || d.visitors > best.visitors ? d : best), null);
  const summary =
    `Daily page views (bars) and visitors (line), ${formatDay(from)} to ${formatDay(to)}. ` +
    `${count.format(totals.pv)} page views from ${count.format(totals.vis)} visitors.` +
    (peak && peak.visitors > 0 ? ` Busiest day ${formatDay(peak.date)} with ${count.format(peak.visitors)} visitors.` : "");

  function indexFromPointer(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = e.clientX - rect.left - M.left;
    return Math.min(n - 1, Math.max(0, Math.floor(px / band)));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!n) return;
    const cur = active ?? n - 1;
    const next =
      e.key === "ArrowLeft" ? cur - 1 : e.key === "ArrowRight" ? cur + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (next === null) {
      if (e.key === "Escape") setActive(null);
      return;
    }
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, next)));
  }

  const activeDay = active !== null ? daily[active] : undefined;
  const tooltipLeft = active !== null ? x(active) : 0;
  const flip = tooltipLeft > width * 0.6;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap items-center gap-4 text-xs text-zinc-600" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[3px]" style={{ background: C.blue }} aria-hidden />
            Page views
          </li>
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: C.orange }} aria-hidden />
            Visitors
          </li>
        </ul>
        <ViewToggle
          showTable={showTable}
          controls={`${id}-table`}
          onToggle={() => setShowTable((v) => !v)}
          chartIcon={BarChart3Icon}
        />
      </div>

      {showTable ? (
        <div id={`${id}-table`} className="max-h-96 overflow-auto rounded-lg border border-zinc-200">
          <table className="w-full text-sm">
            <caption className="sr-only">{summary}</caption>
            <thead className="sticky top-0 bg-zinc-50 text-left text-xs tracking-wide text-zinc-500 uppercase">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Date</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Visitors</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Page views</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {daily.map((d) => (
                <tr key={d.date} className="hover:bg-zinc-50">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal whitespace-nowrap text-zinc-700">
                    {formatLongDay(d.date)}
                  </th>
                  <td className="px-3 py-1.5 text-right">{count.format(d.visitors)}</td>
                  <td className="px-3 py-1.5 text-right">{count.format(d.pageviews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          ref={wrapRef}
          className="relative rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          style={{ height: HEIGHT }}
          tabIndex={0}
          aria-describedby={`${id}-hint`}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((a) => a ?? (n ? n - 1 : null))}
          onBlur={() => setActive(null)}
        >
          <p id={`${id}-hint`} className="sr-only">
            Use the left and right arrow keys to read each day.
          </p>
          {width > 0 && (
            <svg width={width} height={HEIGHT} role="img" aria-label={summary} className="block select-none">
              {ticks.map((t) => (
                <g key={t}>
                  <line
                    x1={M.left}
                    x2={width - M.right}
                    y1={y(t)}
                    y2={y(t)}
                    stroke={t === 0 ? C.baseline : C.grid}
                    strokeWidth={1}
                    shapeRendering="crispEdges"
                  />
                  <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={C.muted} className="tabular-nums">
                    {compact.format(t)}
                  </text>
                </g>
              ))}

              {active !== null && <rect x={M.left + active * band} y={M.top} width={band} height={innerH} fill="#f4f4f5" />}

              <g fill={C.blue}>
                {daily.map((d, i) => (
                  <path
                    key={d.date}
                    d={barPath(x(i) - barW / 2, y(d.pageviews), barW, y(0) - y(d.pageviews))}
                    opacity={active === null || active === i ? 1 : 0.55}
                  />
                ))}
              </g>

              {n > 1 && (
                <path d={linePath} fill="none" stroke={C.orange} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              )}
              {daily.map((d, i) =>
                showMarkers || active === i ? (
                  <circle key={d.date} cx={x(i)} cy={y(d.visitors)} r={4} fill={C.orange} stroke={C.surface} strokeWidth={2} />
                ) : null,
              )}

              {active !== null && (
                <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + innerH} stroke={C.baseline} strokeWidth={1} />
              )}

              {daily.map((d, i) =>
                i % labelEvery === 0 ? (
                  <text
                    key={d.date}
                    x={x(i)}
                    y={HEIGHT - 8}
                    textAnchor={x(i) - 24 < M.left - 8 ? "start" : x(i) + 24 > width ? "end" : "middle"}
                    fontSize={11}
                    fill={C.muted}
                  >
                    {formatShortDay(d.date)}
                  </text>
                ) : null,
              )}

              <rect
                x={M.left}
                y={M.top}
                width={innerW}
                height={innerH}
                fill="transparent"
                onPointerMove={(e) => setActive(indexFromPointer(e))}
                onPointerDown={(e) => setActive(indexFromPointer(e))}
                onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
              />
            </svg>
          )}

          {activeDay && (
            <TooltipCard
              title={formatLongDay(activeDay.date)}
              style={{ top: 8, ...(flip ? { right: width - tooltipLeft + 12 } : { left: tooltipLeft + 12 }) }}
            >
              <TooltipRow color={C.orange} label="Visitors" value={count.format(activeDay.visitors)} />
              <TooltipRow color={C.blue} label="Page views" value={count.format(activeDay.pageviews)} />
            </TooltipCard>
          )}
        </div>
      )}
    </div>
  );
}
