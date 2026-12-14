"use client";

import { Select } from "@base-ui/react/select";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { cn } from "@/lib/utils";

export interface ColorOption {
  name: string;
  hex: string | null;
}

/**
 * Colour filter: a Base UI Select (listbox semantics, typeahead, arrow keys)
 * so each option can show its swatch — a native <select> can't.
 */
export function ColorFilterSelect({
  labelId,
  value,
  options,
  onChange,
  className,
}: {
  /** id of the visible label element (rendered by the caller). */
  labelId: string;
  value: string;
  options: ColorOption[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const byName = new Map(options.map((o) => [o.name, o]));
  // Keep an unknown current value (e.g. a stale URL) selectable/visible.
  const list = value && !byName.has(value) ? [{ name: value, hex: null }, ...options] : options;

  return (
    <Select.Root<string | null>
      value={value || null}
      onValueChange={(v) => onChange(v ?? "")}
      items={[{ value: null, label: "All colours" }, ...list.map((o) => ({ value: o.name, label: o.name }))]}
      modal={false}
    >
      <Select.Trigger
        aria-labelledby={labelId}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-white px-3 text-left text-sm shadow-xs max-lg:h-10 max-md:text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30",
          className,
        )}
      >
        <Select.Value>
          {(v: string | null) =>
            v ? (
              <span className="flex min-w-0 items-center gap-2">
                <ColorSwatch hex={byName.get(v)?.hex} name={v} size="xs" />
                <span className="truncate">{v}</span>
              </span>
            ) : (
              <span className="text-zinc-500">All colours</span>
            )
          }
        </Select.Value>
        <Select.Icon className="text-zinc-400">
          <ChevronsUpDownIcon className="size-4" aria-hidden />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="z-50 outline-none" sideOffset={4} alignItemWithTrigger={false}>
          <Select.Popup className="max-h-[min(20rem,var(--available-height))] min-w-[max(var(--anchor-width),12rem)] overflow-y-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-lg outline-none transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Select.List>
              <Select.Item value={null} className={itemClass}>
                <span className="size-3.5" aria-hidden />
                <Select.ItemText>All colours</Select.ItemText>
                <Select.ItemIndicator className="ml-auto">
                  <CheckIcon className="size-4" aria-hidden />
                </Select.ItemIndicator>
              </Select.Item>
              {list.map((o) => (
                <Select.Item key={o.name} value={o.name} className={itemClass}>
                  <ColorSwatch hex={o.hex} name={o.name} size="xs" />
                  <Select.ItemText>{o.name}</Select.ItemText>
                  <Select.ItemIndicator className="ml-auto">
                    <CheckIcon className="size-4" aria-hidden />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

const itemClass =
  "flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm text-zinc-700 outline-none select-none data-highlighted:bg-zinc-100 data-highlighted:text-zinc-900 data-selected:font-medium";
