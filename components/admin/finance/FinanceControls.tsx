"use client";

import { useId, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { CalendarIcon, ChevronDownIcon, DownloadIcon, FileSpreadsheetIcon, ReceiptIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Spinner } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  MAX_RANGE_DAYS,
  RANGE_PRESETS,
  validateRange,
  type DayRange,
  type RangePreset,
  type ResolvedRange,
} from "./date-range";
import type { ExportKind } from "./useCsvExport";

/**
 * Date-range control: presets in a native select (accessible, mobile friendly),
 * with "Custom" revealing two date inputs that only apply on submit.
 */
export function RangeControl({
  range,
  today,
  onPreset,
  onCustom,
  presets,
  label = "Date range",
}: {
  range: ResolvedRange;
  today: string;
  onPreset: (preset: RangePreset) => void;
  onCustom: (range: DayRange) => void;
  /** Restrict the preset list (default: all presets). */
  presets?: readonly RangePreset[];
  label?: string;
}) {
  const id = useId();
  const [customOpen, setCustomOpen] = useState(false);
  const showCustom = customOpen || range.preset === "custom";

  return (
    <div className="flex flex-wrap items-end gap-2 max-sm:w-full">
      <div className="grid gap-1 max-sm:w-full">
        <Label htmlFor={`${id}-preset`} className="text-xs text-zinc-500">
          {label}
        </Label>
        <div className="relative">
          <CalendarIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
          <NativeSelect
            id={`${id}-preset`}
            className="h-9 w-full bg-white pl-9 sm:w-44"
            value={showCustom ? "custom" : range.preset}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "custom") {
                setCustomOpen(true);
              } else {
                setCustomOpen(false);
                onPreset(value as RangePreset);
              }
            }}
          >
            {RANGE_PRESETS.filter((p) => !presets || presets.includes(p.id)).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value="custom">Custom range…</option>
          </NativeSelect>
        </div>
      </div>
      {showCustom && (
        // Keyed so the drafts reset whenever the applied range changes (e.g. back/forward navigation).
        <CustomRangeForm
          key={`${range.from}:${range.to}`}
          idPrefix={id}
          initial={range}
          today={today}
          onApply={(r) => {
            setCustomOpen(false);
            onCustom(r);
          }}
        />
      )}
    </div>
  );
}

function CustomRangeForm({
  idPrefix,
  initial,
  today,
  onApply,
}: {
  idPrefix: string;
  initial: DayRange;
  today: string;
  onApply: (range: DayRange) => void;
}) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [error, setError] = useState<string | null>(null);
  const errorId = `${idPrefix}-range-error`;

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      aria-label="Custom date range"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = validateRange(from, to);
        setError(problem);
        if (!problem) onApply({ from, to });
      }}
    >
      <div className="grid gap-1">
        <Label htmlFor={`${idPrefix}-from`} className="text-xs text-zinc-500">
          From
        </Label>
        <Input
          id={`${idPrefix}-from`}
          type="date"
          className="h-9 w-40 bg-white"
          value={from}
          max={to || today}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setFrom(e.target.value)}
        />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${idPrefix}-to`} className="text-xs text-zinc-500">
          To
        </Label>
        <Input
          id={`${idPrefix}-to`}
          type="date"
          className="h-9 w-40 bg-white"
          value={to}
          min={from}
          max={today}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <Button type="submit" variant="outline" size="lg" className="h-9">
        Apply
      </Button>
      <p id={errorId} role="alert" className={cn("basis-full text-xs text-red-600", !error && "sr-only")}>
        {error ?? ""}
      </p>
      {!error && <p className="sr-only">Ranges can be up to {MAX_RANGE_DAYS} days long.</p>}
    </form>
  );
}

const itemClass =
  "flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none select-none data-highlighted:bg-zinc-100 data-disabled:opacity-50";

/** "Export" dropdown offering both CSVs for the selected range. */
export function ExportMenu({
  pending,
  status,
  onExport,
}: {
  pending: ExportKind | null;
  status: string;
  onExport: (kind: ExportKind) => void;
}) {
  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          disabled={pending !== null}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-9 gap-1.5 bg-white")}
        >
          {pending ? <Spinner label={`Exporting ${pending}`} className="size-3.5" /> : <DownloadIcon aria-hidden />}
          Export
          <ChevronDownIcon className="size-3.5 text-zinc-500" aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="end" className="z-50">
            <Menu.Popup className="w-60 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
              <Menu.Item className={itemClass} onClick={() => onExport("orders")}>
                <FileSpreadsheetIcon className="size-4 text-zinc-500" aria-hidden />
                <span className="grid">
                  <span>Orders CSV</span>
                  <span className="text-xs text-zinc-500">Every order placed in the range</span>
                </span>
              </Menu.Item>
              <Menu.Item className={itemClass} onClick={() => onExport("transactions")}>
                <ReceiptIcon className="size-4 text-zinc-500" aria-hidden />
                <span className="grid">
                  <span>Transactions CSV</span>
                  <span className="text-xs text-zinc-500">Payments and refunds in the range</span>
                </span>
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </>
  );
}
