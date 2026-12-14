"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_PRESET,
  rangeFromParams,
  rangeKeys,
  shopToday,
  type DayRange,
  type RangeParamOptions,
  type RangePreset,
  type ResolvedRange,
} from "@/components/admin/finance/date-range";

/**
 * A shop-local date range stored in the URL. With a `prefix`, several
 * independent ranges can coexist on one page (e.g. the page range and the
 * "Visitors by location" range → ?range=… & ?locRange=…).
 */
export function useUrlRange(opts: RangeParamOptions = {}): {
  range: ResolvedRange;
  today: string;
  setPreset: (preset: RangePreset) => void;
  setCustom: (range: DayRange) => void;
} {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = shopToday();
  const range = rangeFromParams(new URLSearchParams(searchParams.toString()), today, opts);
  const keys = rangeKeys(opts.prefix);
  const defaultPreset = opts.defaultPreset ?? DEFAULT_PRESET;

  const replace = useCallback(
    (update: (p: URLSearchParams) => void) => {
      const next = new URLSearchParams(searchParams.toString());
      update(next);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname],
  );

  const setPreset = useCallback(
    (preset: RangePreset) =>
      replace((p) => {
        p.delete(keys.from);
        p.delete(keys.to);
        if (preset === defaultPreset) p.delete(keys.range); // keep default URLs clean
        else p.set(keys.range, preset);
      }),
    [replace, keys.from, keys.to, keys.range, defaultPreset],
  );
  const setCustom = useCallback(
    ({ from, to }: DayRange) =>
      replace((p) => {
        p.delete(keys.range);
        p.set(keys.from, from);
        p.set(keys.to, to);
      }),
    [replace, keys.from, keys.to, keys.range],
  );

  return { range, today, setPreset, setCustom };
}
