"use client";

import { ColorSwatch } from "@/components/common/ColorSwatch";
import { useStoreColorHex } from "@/hooks/useColorHex";
import { useIsClient } from "@/components/products/swatches/use-is-client";

const MAX_SHOWN = 5;

/**
 * Tiny colour chips under a product card's price. Hexes passed from the server
 * (`hexes`) render identically in SSR and hydration; when a card has none
 * (e.g. related / recently viewed rows), chips start hatched and pick up the
 * store's facet colours after mount — same size, so nothing shifts.
 */
export function CardSwatches({ colors, hexes }: { colors: string[]; hexes?: (string | null)[] }) {
  const isClient = useIsClient();
  const storeHex = useStoreColorHex();
  if (!colors.length) return null;

  const shown = colors.slice(0, MAX_SHOWN);
  const extra = colors.length - shown.length;

  return (
    <div className="flex h-3.5 items-center gap-1">
      <span className="sr-only">
        {colors.length === 1 ? "Colour" : `Available in ${colors.length} colours`}: {colors.join(", ")}
      </span>
      {shown.map((c, i) => (
        <ColorSwatch key={c} name={c} size="xs" hex={hexes?.[i] ?? (isClient ? storeHex(c) : null)} />
      ))}
      {extra > 0 && (
        <span aria-hidden className="ml-0.5 text-[11px] leading-none font-medium text-muted-foreground tabular-nums">
          +{extra}
        </span>
      )}
    </div>
  );
}
