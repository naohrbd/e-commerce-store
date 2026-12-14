"use client";

import { CheckIcon } from "lucide-react";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { isLightHex } from "@/components/products/swatches/use-is-client";
import { cn } from "@/lib/utils";

/**
 * Square colour-chip grid for the catalog colour filter. Each chip is a real
 * (visually hidden) checkbox, so keyboard, form semantics and screen readers
 * work as before; the accessible name is the colour name.
 */
export function ColorFilterGrid({
  options,
  selected,
  colorHex,
  onToggle,
}: {
  options: string[];
  selected: string[];
  colorHex: Record<string, string> | undefined;
  onToggle: (value: string) => void;
}) {
  const selectedInOrder = options.filter((o) => selected.includes(o));

  return (
    <div className="grid gap-2.5">
      <div className="grid grid-cols-6 gap-1.5">
        {options.map((o) => {
          const checked = selected.includes(o);
          const hex = colorHex?.[o] ?? null;
          return (
            <label
              key={o}
              title={o}
              className="group/swatch relative grid aspect-square min-h-9 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-muted/70 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(o)} />
              <span className="sr-only">{o}</span>
              <ColorSwatch
                hex={hex}
                name={o}
                size="md"
                selected={checked}
                className="transition-transform group-hover/swatch:scale-105 dark:ring-offset-zinc-900"
              />
              {checked && (
                <CheckIcon
                  aria-hidden
                  strokeWidth={3}
                  className={cn(
                    "pointer-events-none absolute size-3.5",
                    isLightHex(hex) ? "text-zinc-900" : "text-white",
                  )}
                />
              )}
            </label>
          );
        })}
      </div>
      <p className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
        {selectedInOrder.length > 0 ? (
          <>
            <span className="font-medium text-foreground">Selected:</span> {selectedInOrder.join(", ")}
          </>
        ) : (
          "Any colour"
        )}
      </p>
    </div>
  );
}
