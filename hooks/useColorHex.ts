"use client";

import { useMemo } from "react";
import { useGetFacetsQuery } from "@/redux/api/catalogApi";
import { useListAttributesQuery } from "@/redux/api/adminApi";

/**
 * Colour name → hex lookup for the STOREFRONT (public facets, cached by RTK
 * Query, so it's one request shared by every swatch on the page).
 */
export function useStoreColorHex(): (name: string | null | undefined) => string | null {
  const { data } = useGetFacetsQuery();
  return useMemo(() => {
    const map = data?.colorHex ?? {};
    return (name) => (name ? (map[name] ?? null) : null);
  }, [data]);
}

/** Colour name → hex lookup for the ADMIN panel (Admin → Attributes → Colours). */
export function useAdminColorHex(): (name: string | null | undefined) => string | null {
  const { data } = useListAttributesQuery();
  return useMemo(() => {
    const map = new Map(
      (data ?? []).filter((a) => a.type === "color").map((a) => [a.name.toLowerCase(), a.hex] as const),
    );
    return (name) => (name ? (map.get(name.toLowerCase()) ?? null) : null);
  }, [data]);
}
