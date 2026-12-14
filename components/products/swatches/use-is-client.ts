"use client";
import { isLight } from "@/components/common/ColorSwatch";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * False on the server AND during hydration, true afterwards. Gate anything
 * that depends on client-only data (e.g. the RTK-cached facets colour map) so
 * the hydration render matches the server HTML exactly.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Perceived-lightness check for picking a contrasting check-mark colour. */
/** Re-exported from the shared swatch so there's one definition. */
export function isLightHex(hex: string | null | undefined): boolean {
  return Boolean(hex) && isLight(hex!);
}
