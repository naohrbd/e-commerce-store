"use client";

import type { ReactNode } from "react";
import { TableIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { C, type Bins } from "./chart-utils";

/** Threshold legend for a sequential scale: "none" tint, then each bin light → dark. */
export function SeqLegend({ title, bins, noneLabel }: { title: string; bins: Bins; noneLabel: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
      <span className="font-medium text-zinc-700">{title}</span>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label={`${title} colour scale`}>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[3px] ring-1 ring-zinc-300 ring-inset" style={{ background: C.empty }} aria-hidden />
          {noneLabel}
        </li>
        {bins.labels.map((label, i) => (
          <li key={label} className="flex items-center gap-1.5 tabular-nums">
            <span className="inline-block size-3 rounded-[3px]" style={{ background: bins.colors[i] }} aria-hidden />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tooltip readout row: value leads (strong), label follows; optional line key in the series colour. */
export function TooltipRow({ color, label, value }: { color?: string; label: string; value: string }) {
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

/** "View as table" ⇄ "View as chart" toggle. */
export function ViewToggle({
  showTable,
  controls,
  onToggle,
  chartIcon: ChartIcon,
  chartLabel = "View as chart",
}: {
  showTable: boolean;
  controls: string;
  onToggle: () => void;
  chartIcon: LucideIcon;
  chartLabel?: string;
}) {
  return (
    <Button variant="ghost" size="sm" aria-expanded={showTable} aria-controls={controls} onClick={onToggle}>
      {showTable ? <ChartIcon aria-hidden /> : <TableIcon aria-hidden />}
      {showTable ? chartLabel : "View as table"}
    </Button>
  );
}

export function NoData({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-zinc-500">{children}</p>;
}

/** Floating tooltip card used by every chart (pointer-events off so it never steals hover). */
export function TooltipCard({
  style,
  title,
  children,
}: {
  style: React.CSSProperties;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="pointer-events-none absolute z-10 w-52 rounded-lg border border-zinc-200 bg-white p-3 text-xs shadow-lg"
      style={style}
      aria-live="polite"
    >
      <p className="mb-2 font-medium text-zinc-900">{title}</p>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">{children}</dl>
    </div>
  );
}
