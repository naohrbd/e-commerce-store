"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { AnalyticsSummary } from "@/types";
import { cn } from "@/lib/utils";
import { count, makeBins, useWidth } from "./chart-utils";
import { SeqLegend, TooltipCard, TooltipRow } from "./parts";

/** Bangladesh's week starts on Saturday: rows run Sat → Fri (API weekday 0 = Sunday). */
const WEEK = [6, 0, 1, 2, 3, 4, 5] as const;
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

const hourShort = (h: number) => `${h % 12 || 12}${h < 12 ? "a" : "p"}`;
const hourLong = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
const slotLabel = (h: number) => `${hourLong(h)} – ${hourLong((h + 1) % 24)}`;

/** Below this width 24 hour columns don't fit, so hours become rows and days columns. */
const VERTICAL_BELOW = 520;

/**
 * Weekday × hour heat map of page views (Asia/Dhaka). A real <table> so screen
 * readers get row/column headers and an sr-only value per cell; sighted keyboard
 * users get one tab stop and arrow-key navigation with the same tooltip as hover.
 * On narrow screens the axes swap, so the whole week fits without sideways scrolling.
 */
export function VisitHeatmap({ cells }: { cells: AnalyticsSummary["heatmap"] }) {
  const id = useId();
  const grid = useMemo(() => {
    const g = WEEK.map(() => HOURS.map(() => 0));
    for (const c of cells) {
      const row = WEEK.indexOf(c.weekday as (typeof WEEK)[number]);
      if (row >= 0 && c.hour >= 0 && c.hour < 24) g[row]![c.hour]! += c.pageviews;
    }
    return g;
  }, [cells]);
  const max = Math.max(0, ...grid.flat());
  const bins = useMemo(() => makeBins(max, "linear"), [max]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [measureRef, width] = useWidth<HTMLDivElement>();
  const vertical = width > 0 && width < VERTICAL_BELOW;
  const [active, setActiveState] = useState<{ r: number; h: number; y: React.CSSProperties; pos: { left: number } | { right: number } } | null>(null);

  /** Activates a cell and anchors the tooltip under it (measured from the DOM at event time). */
  function setActive(cell: { r: number; h: number } | null) {
    const wrap = wrapRef.current;
    const el = cell && wrap?.querySelector<HTMLElement>(`[data-cell="${cell.r}-${cell.h}"]`);
    if (!cell || !wrap || !el) return setActiveState(null);
    const w = wrap.getBoundingClientRect();
    const c = el.getBoundingClientRect();
    const x = c.left - w.left + c.width / 2;
    // Lower rows open the tooltip upwards so it never spills out of the scroll box.
    const lower = vertical ? cell.h >= 12 : cell.r >= 4;
    const y: React.CSSProperties = lower ? { bottom: w.bottom - c.top + 6 } : { top: c.bottom - w.top + 6 };
    setActiveState({ ...cell, y, pos: x > w.width * 0.6 ? { right: w.width - x - 12 } : { left: x - 12 } });
  }

  const busiest = useMemo(() => {
    let best = { r: 0, h: 0, v: 0 };
    grid.forEach((row, r) => row.forEach((v, h) => v > best.v && (best = { r, h, v })));
    return best;
  }, [grid]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const cur = active ?? { r: 0, h: 0 };
    // [day, hour] step; the arrows follow what's on screen when the axes are swapped.
    const moves: Record<string, [number, number]> = vertical
      ? { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      : { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (e.key === "Escape") return setActive(null);
    if (e.key === "Home") return (e.preventDefault(), setActive({ r: cur.r, h: 0 }));
    if (e.key === "End") return (e.preventDefault(), setActive({ r: cur.r, h: 23 }));
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    setActive({ r: Math.min(6, Math.max(0, cur.r + m[0])), h: Math.min(23, Math.max(0, cur.h + m[1])) });
  }

  const activeValue = active ? grid[active.r]![active.h]! : 0;

  const cell = (r: number, h: number) => {
    const v = grid[r]![h]!;
    const isActive = active?.r === r && active.h === h;
    return (
      <td key={vertical ? r : h} className="p-0" onPointerEnter={() => setActive({ r, h })}>
        <div
          data-cell={`${r}-${h}`}
          className={cn(
            "rounded-[3px] transition-shadow",
            vertical ? "h-5" : "h-6",
            isActive && "ring-2 ring-zinc-900 ring-offset-1",
            v === 0 && "ring-1 ring-zinc-200 ring-inset",
          )}
          style={{ background: bins.colorOf(v) }}
        >
          <span className="sr-only">{count.format(v)} page views</span>
        </div>
      </td>
    );
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeqLegend title="Page views per hour" bins={bins} noneLabel="None" />
        <p className="text-xs text-zinc-500">Times in Bangladesh time (GMT+6)</p>
      </div>

      <div ref={measureRef} className="overflow-x-auto">
        <div
          ref={wrapRef}
          className={cn(
            "relative rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
            !vertical && "min-w-[560px]",
          )}
          tabIndex={0}
          aria-describedby={`${id}-hint`}
          onKeyDown={onKeyDown}
          onFocus={() => !active && setActive({ r: busiest.r, h: busiest.h })}
          onBlur={() => setActive(null)}
          // Touch: keep the tooltip after the finger lifts (tapping elsewhere blurs it).
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          <p id={`${id}-hint`} className="sr-only">
            Use the arrow keys to move between hours and days.
          </p>
          <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs">
            <caption className="sr-only">
              {vertical
                ? "Page views by hour of day (rows) and day of week (columns, Saturday to Friday), Bangladesh time."
                : "Page views by day of week (rows, Saturday to Friday) and hour of day (columns), Bangladesh time."}
              {max > 0 &&
                ` Busiest slot: ${DAY_LONG[WEEK[busiest.r]!]} ${slotLabel(busiest.h)} with ${count.format(busiest.v)} page views.`}
            </caption>
            <colgroup>
              <col className="w-10" />
              {(vertical ? WEEK : HOURS).map((c) => (
                <col key={c} />
              ))}
            </colgroup>
            {vertical ? (
              <>
                <thead>
                  <tr>
                    <td />
                    {WEEK.map((wd) => (
                      <th key={wd} scope="col" className="pb-1 text-center font-normal text-zinc-600">
                        <abbr title={DAY_LONG[wd]} className="no-underline">
                          {DAY_SHORT[wd]}
                        </abbr>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {HOURS.map((h) => (
                    <tr key={h}>
                      <th scope="row" className="pr-2 text-left font-normal text-zinc-500 tabular-nums">
                        <span aria-hidden className={cn(h % 3 !== 0 && "invisible")}>
                          {hourShort(h)}
                        </span>
                        <span className="sr-only">{slotLabel(h)}</span>
                      </th>
                      {WEEK.map((_, r) => cell(r, h))}
                    </tr>
                  ))}
                </tbody>
              </>
            ) : (
              <>
                <thead>
                  <tr>
                    <td />
                    {HOURS.map((h) => (
                      <th key={h} scope="col" className="pb-1 text-center font-normal text-zinc-500 tabular-nums">
                        <span aria-hidden className={cn(h % 3 !== 0 && "invisible")}>
                          {hourShort(h)}
                        </span>
                        <span className="sr-only">{slotLabel(h)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {WEEK.map((wd, r) => (
                    <tr key={wd}>
                      <th scope="row" className="pr-2 text-left font-normal text-zinc-600">
                        <abbr title={DAY_LONG[wd]} className="no-underline">
                          {DAY_SHORT[wd]}
                        </abbr>
                      </th>
                      {HOURS.map((h) => cell(r, h))}
                    </tr>
                  ))}
                </tbody>
              </>
            )}
          </table>

          {active && (
            <TooltipCard
              title={`${DAY_LONG[WEEK[active.r]!]}, ${slotLabel(active.h)}`}
              style={{ ...active.y, ...active.pos }}
            >
              <TooltipRow label="Page views" value={count.format(activeValue)} />
            </TooltipCard>
          )}
        </div>
      </div>
    </div>
  );
}
