"use client";

import { ColorSwatch } from "@/components/common/ColorSwatch";
import { useStoreColorHex } from "@/hooks/useColorHex";
import { useIsClient } from "@/components/products/swatches/use-is-client";

/**
 * Product-page colour picker: square swatches with the chosen colour named in
 * the label ("Color: Black"). Hex comes from the product's own swatch map
 * first, then the store facets (client-only, after hydration), then a CSS
 * colour keyword; anything else renders as the hatched fallback chip.
 */
export function ColorOptionPicker({
  value,
  options,
  isAvailable,
  onSelect,
  swatches,
}: {
  value: string | null;
  options: string[];
  isAvailable: (option: string) => boolean;
  onSelect: (option: string) => void;
  swatches?: Record<string, string>;
}) {
  const isClient = useIsClient();
  const storeHex = useStoreColorHex();
  const id = "opt-color";

  const hexFor = (option: string): string | null => {
    if (swatches?.[option]) return swatches[option];
    if (!isClient) return null;
    const named = option.toLowerCase().replace(/\s+/g, "");
    return storeHex(option) ?? (CSS.supports("color", named) ? named : null);
  };

  return (
    <div className="grid gap-2.5">
      <p id={id} className="text-sm font-medium">
        Color
        {value ? (
          <span className="font-normal text-muted-foreground">: {value}</span>
        ) : (
          <span className="sr-only">: none selected</span>
        )}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const selected = value === option;
          const available = isAvailable(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              // Unavailable colours stay focusable/selectable so shoppers can
              // still switch the size; the CTA helper explains the state.
              aria-label={available ? option : `${option} (out of stock for this selection)`}
              title={available ? option : `${option} — out of stock for this selection`}
              onClick={() => onSelect(option)}
              className="grid size-11 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-muted/70"
            >
              <ColorSwatch
                hex={hexFor(option)}
                name={option}
                size="lg"
                selected={selected}
                muted={!available}
                className="dark:ring-offset-zinc-900"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
