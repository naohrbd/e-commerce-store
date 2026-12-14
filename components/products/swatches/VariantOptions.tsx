"use client";

import { ColorSwatch } from "@/components/common/ColorSwatch";
import { useStoreColorHex } from "@/hooks/useColorHex";
import { useIsClient } from "@/components/products/swatches/use-is-client";

/** "■ Black · M" — variant summary for cart lines and order items. */
export function VariantOptions({ color, size }: { color: string | null; size: string | null }) {
  const isClient = useIsClient();
  const storeHex = useStoreColorHex();
  if (!color && !size) return null;

  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {color && <ColorSwatch name={color} size="xs" hex={isClient ? storeHex(color) : null} />}
      <span className="min-w-0 truncate">{[color, size].filter(Boolean).join(" · ")}</span>
    </p>
  );
}
