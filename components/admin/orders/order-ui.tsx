"use client";

import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/shop-config";

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; pill: string; dot: string }> = {
  pending: { label: "Pending", pill: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  confirmed: { label: "Confirmed", pill: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  processing: { label: "Processing", pill: "bg-violet-50 text-violet-800 ring-violet-200", dot: "bg-violet-500" },
  shipped: { label: "Shipped", pill: "bg-blue-50 text-blue-800 ring-blue-200", dot: "bg-blue-500" },
  delivered: { label: "Delivered", pill: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  cancelled: { label: "Cancelled", pill: "bg-zinc-100 text-zinc-600 ring-zinc-200", dot: "bg-zinc-400" },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; pill: string }> = {
  pending: { label: "Unpaid", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  paid: { label: "Paid", pill: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  failed: { label: "Failed", pill: "bg-rose-50 text-rose-700 ring-rose-200" },
  refunded: { label: "Refunded", pill: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { cod: "Cash on delivery" };

const PILL = "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset";

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const m = ORDER_STATUS_META[status];
  return (
    <span className={cn(PILL, m.pill, className)}>
      <span className={cn("size-1.5 rounded-full", m.dot)} aria-hidden />
      {m.label}
    </span>
  );
}

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const m = PAYMENT_STATUS_META[status];
  return <span className={cn(PILL, m.pill, className)}>{m.label}</span>;
}

/** Deterministic soft colour per customer, so the same person is easy to spot. */
const AVATAR_TONES = [
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

export function CustomerAvatar({ name, seed, className }: { name: string; seed: string; className?: string }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        AVATAR_TONES[h % AVATAR_TONES.length],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 hours ago", "yesterday"… (client-only: depends on the current time). */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

const FLOW: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered"];

/** Horizontal fulfilment tracker; a cancelled order shows where it stopped. */
export function OrderProgress({
  status,
  history,
}: {
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
}) {
  const cancelled = status === "cancelled";
  // Furthest step reached (a cancelled order keeps the last step before cancelling).
  const reached = Math.max(...history.map((h) => FLOW.indexOf(h.status)), cancelled ? 0 : FLOW.indexOf(status));
  return (
    <ol className="flex items-start" aria-label={cancelled ? "Order cancelled" : `Order progress: ${ORDER_STATUS_META[status].label}`}>
      {FLOW.map((step, i) => {
        const done = i <= reached && !(cancelled && i > reached);
        const current = !cancelled && i === reached;
        return (
          <li key={step} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-3 right-1/2 h-0.5 w-full -translate-y-1/2",
                  i <= reached ? (cancelled ? "bg-zinc-300" : "bg-primary") : "bg-zinc-200",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 inline-flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ring-4 ring-white",
                done ? (cancelled ? "bg-zinc-400 text-white" : "bg-primary text-primary-foreground") : "bg-zinc-200 text-zinc-500",
                current && "ring-primary/20",
              )}
            >
              {done ? <CheckIcon className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-[11px] leading-tight", done ? "font-medium text-zinc-800" : "text-zinc-500")}>
              {ORDER_STATUS_META[step].label}
              {current && <span className="sr-only"> (current)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
