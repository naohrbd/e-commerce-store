"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { TableIcon, BarChart3Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FinanceSummary } from "@/types";
import { formatDay, formatLongDay, formatShortDay } from "./date-range";

type Day = FinanceSummary["daily"][number];

/**
 * Chart tokens (dataviz reference palette, light surface). Slot 1 (blue) = gross
 * sales bars, slot 2 (orange) = collected line; validated as a pair (CVD ΔE 24.7).
 * Both are money on ONE shared axis — never a second y-scale.
 */
const C = {
  gross: "#2a78d6",
  collected: "#eb6834",
  surface: "#ffffff",
  grid: "#e4e4e7", // zinc-200 hairline
  baseline: "#a1a1aa", // zinc-400
  muted: "#71717a", // zinc-500 axis text
};

const HEIGHT = 260;
const M = { top: 12, right: 12, bottom: 28, left: 52 };
const count = new Intl.NumberFormat("en-BD");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Rounds up to a 1/2/2.5/5 × 10^n step so ticks are clean numbers. */
function niceTicks(maxMinor: number, target = 4): number[] {
  const max = Math.max(maxMinor / 100, 1);
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((s) => s * pow >= raw) ?? 10) * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i * step <= top + step * 1e-6; i++) ticks.push(Math.round(i * step * 100));
  return ticks;
}

/** Bar path with 4px rounded data-end (top) and a square baseline. */
function barPath(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  if (w < 6 || r < 1) return `M${x},${y + h}V${y}H${x + w}V${y + h}Z`;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Element width via ResizeObserver. Uses a callback ref (element in state) so
 * the observer re-attaches when the chart remounts after the table toggle.
 */
function useWidth<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, width] as const;
}

export function RevenueChart({ daily, from, to }: { daily: Day[]; from: string; to: string }) {
  const id = useId();
  const [showTable, setShowTable] = useState(false);
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const n = daily.length;
  const maxValue = Math.max(0, ...daily.map((d) => Math.max(d.grossSales, d.collected)));
  const ticks = useMemo(() => niceTicks(maxValue), [maxValue]);
  const yMax = ticks.at(-1)!;

  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const band = n ? innerW / n : 0;
  // ≤ 24px bars, leave a 2px surface gap between neighbours (shrinks gracefully for 366 days).
  const gap = band >= 6 ? Math.max(2, band * 0.3) : band >= 2 ? 1 : 0;
  const barW = Math.max(0.5, Math.min(24, band - gap));
  const x = (i: number) => M.left + i * band + band / 2;
  const y = (v: number) => M.top + innerH - (yMax ? (v / yMax) * innerH : 0);

  // Thin x labels so they never collide (~72px per label).
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(innerW / 72))));
  const showMarkers = n <= 31;

  const linePath = daily.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.collected).toFixed(1)}`).join("");

  const totals = daily.reduce(
    (acc, d) => ({
      gross: acc.gross + d.grossSales,
      collected: acc.collected + d.collected,
      refunded: acc.refunded + d.refunded,
      orders: acc.orders + d.orders,
    }),
    { gross: 0, collected: 0, refunded: 0, orders: 0 },
  );
  const peak = daily.reduce<Day | null>((best, d) => (!best || d.grossSales > best.grossSales ? d : best), null);
  const summary =
    `Daily gross sales (bars) and payments collected (line), ${formatDay(from)} to ${formatDay(to)}. ` +
    `Total gross ${formatMoney(totals.gross)} from ${count.format(totals.orders)} orders; collected ${formatMoney(totals.collected)}.` +
    (peak && peak.grossSales > 0 ? ` Busiest day ${formatDay(peak.date)} with ${formatMoney(peak.grossSales)}.` : "");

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
        {/* Legend: rect for bars, line key for the line — identity never by colour alone. */}
        <ul className="flex flex-wrap items-center gap-4 text-xs text-zinc-600" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[3px]" style={{ background: C.gross }} aria-hidden />
            Gross sales
          </li>
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: C.collected }} aria-hidden />
            Collected
          </li>
          <li className="text-zinc-400">BDT</li>
        </ul>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={showTable}
          aria-controls={`${id}-table`}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? <BarChart3Icon aria-hidden /> : <TableIcon aria-hidden />}
          {showTable ? "View as chart" : "View as table"}
        </Button>
      </div>

      {showTable ? (
        <div id={`${id}-table`} className="max-h-96 overflow-auto rounded-lg border border-zinc-200">
          <table className="w-full text-sm">
            <caption className="sr-only">{summary}</caption>
            <thead className="sticky top-0 bg-zinc-50 text-left text-xs tracking-wide text-zinc-500 uppercase">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Date</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Gross sales</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Orders</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Collected</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Refunded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {daily.map((d) => (
                <tr key={d.date} className="hover:bg-zinc-50">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal whitespace-nowrap text-zinc-700">
                    {formatLongDay(d.date)}
                  </th>
                  <td className="px-3 py-1.5 text-right">{formatMoney(d.grossSales)}</td>
                  <td className="px-3 py-1.5 text-right">{count.format(d.orders)}</td>
                  <td className="px-3 py-1.5 text-right">{formatMoney(d.collected)}</td>
                  <td className="px-3 py-1.5 text-right">{d.refunded ? formatMoney(d.refunded) : "—"}</td>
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
              {/* Gridlines + y ticks */}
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
                    {compact.format(t / 100)}
                  </text>
                </g>
              ))}

              {/* Crosshair band highlight */}
              {active !== null && (
                <rect x={M.left + active * band} y={M.top} width={band} height={innerH} fill="#f4f4f5" />
              )}

              {/* Gross sales bars */}
              <g fill={C.gross}>
                {daily.map((d, i) => (
                  <path
                    key={d.date}
                    d={barPath(x(i) - barW / 2, y(d.grossSales), barW, y(0) - y(d.grossSales))}
                    opacity={active === null || active === i ? 1 : 0.55}
                  />
                ))}
              </g>

              {/* Collected line (+ markers with a 2px surface ring when sparse) */}
              {n > 1 && (
                <path d={linePath} fill="none" stroke={C.collected} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              )}
              {daily.map((d, i) =>
                showMarkers || active === i ? (
                  <circle key={d.date} cx={x(i)} cy={y(d.collected)} r={4} fill={C.collected} stroke={C.surface} strokeWidth={2} />
                ) : null,
              )}

              {/* Crosshair */}
              {active !== null && (
                <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + innerH} stroke={C.baseline} strokeWidth={1} />
              )}

              {/* X labels (thinned) */}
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

              {/* Hit layer: the whole plot is the target; snaps to the nearest day. */}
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
            <div
              className="pointer-events-none absolute top-2 z-10 w-52 rounded-lg border border-zinc-200 bg-white p-3 text-xs shadow-lg"
              style={flip ? { right: width - tooltipLeft + 12 } : { left: tooltipLeft + 12 }}
              aria-live="polite"
            >
              <p className="mb-2 font-medium text-zinc-900">{formatLongDay(activeDay.date)}</p>
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
                <TooltipRow color={C.gross} label="Gross sales" value={formatMoney(activeDay.grossSales)} />
                <TooltipRow label="Orders" value={count.format(activeDay.orders)} />
                <TooltipRow color={C.collected} label="Collected" value={formatMoney(activeDay.collected)} />
                <TooltipRow label="Refunded" value={formatMoney(activeDay.refunded)} />
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TooltipRow({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <>
      <dt className="flex items-center gap-1.5 text-zinc-500">
        <span
          className={cn("inline-block h-0.5 w-3 rounded-full", !color && "bg-transparent")}
          style={color ? { background: color } : undefined}
          aria-hidden
        />
        {label}
      </dt>
      <dd className="text-right font-semibold text-zinc-900 tabular-nums">{value}</dd>
    </>
  );
}
