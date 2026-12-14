import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Standard admin page heading: title, optional description and actions. */
export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </header>
  );
}

/** Plain white admin panel/card. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-zinc-200 bg-white shadow-xs", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/**
 * KPI tile. `delta` is a fraction (0.12 = +12%) vs. the previous period;
 * set `invertDelta` for metrics where down is good (e.g. refunds).
 */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  invertDelta = false,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  delta?: number | null;
  invertDelta?: boolean;
  tone?: "default" | "warning" | "danger";
}) {
  const showDelta = delta !== undefined && delta !== null && Number.isFinite(delta);
  const good = showDelta && (invertDelta ? delta! <= 0 : delta! >= 0);
  return (
    <div
      className={cn(
        "rounded-xl border bg-white p-3.5 shadow-xs sm:p-5",
        tone === "warning" ? "border-amber-200" : tone === "danger" ? "border-red-200" : "border-zinc-200",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500 sm:text-sm">{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-zinc-400 max-sm:hidden" aria-hidden />}
      </div>
      <p className="mt-1.5 text-[clamp(1rem,5vw,1.25rem)] font-semibold tracking-tight [overflow-wrap:break-word] text-zinc-900 tabular-nums sm:mt-2 sm:text-2xl">
        {value}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
        {showDelta && (
          <span className={cn("inline-flex items-center gap-0.5 font-medium", good ? "text-emerald-600" : "text-red-600")}>
            {delta! >= 0 ? <ArrowUpRightIcon className="size-3.5" aria-hidden /> : <ArrowDownRightIcon className="size-3.5" aria-hidden />}
            {Math.abs(delta! * 100).toFixed(1)}%
            <span className="sr-only">{delta! >= 0 ? "increase" : "decrease"} vs previous period</span>
          </span>
        )}
        {hint}
      </div>
    </div>
  );
}

/** Relative change helper for StatCard deltas; null when there's no baseline. */
export function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}
