"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, NativeSelect } from "@/components/ui/input";
import { Sheet } from "@/components/ui/dialog";
import { ActiveFilters } from "@/components/products/ActiveFilters";
import { CatalogFilters } from "@/components/products/CatalogFilters";
import { ProductResults } from "@/components/products/ProductResults";
import {
  DEFAULT_SORT,
  SORT_LABELS,
  catalogQueryString,
  hasActiveFilters,
  parseCatalogParams,
} from "@/components/products/catalog-params";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useGetFacetsQuery } from "@/redux/api/catalogApi";
import { PRODUCT_SORTS, type ProductSort } from "@/lib/shop-config";
import type { ProductListParams, ProductListResponse } from "@/types";

/**
 * Client catalog: search, filters, sort and infinite results. All state lives
 * in the URL (shareable, back/forward friendly); this component only reads it
 * and writes it with `router.replace`.
 */
/** First results page rendered on the server for a given query string. */
export interface InitialCatalogPage {
  key: string;
  page: ProductListResponse;
}

export function Catalog({
  initial = null,
  colorHex,
  resultsPath,
}: {
  initial?: InitialCatalogPage | null;
  /** Colour name → hex from the server-side facets (keeps card swatches SSR-consistent). */
  colorHex?: Record<string, string>;
  /**
   * Where filtered results live. When it differs from the current page (the
   * home page's catalogue preview), changing a filter or sort continues on
   * that page (/products) instead of filtering in place.
   */
  resultsPath?: string;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const params = useMemo(
    () => parseCatalogParams(searchParams),
    [searchParams],
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const facets = useGetFacetsQuery();

  const replaceParams = useCallback(
    (next: ProductListParams) => {
      const qs = catalogQueryString(next);
      if (resultsPath && resultsPath !== pathname) {
        router.push(qs ? `${resultsPath}?${qs}` : resultsPath);
        return;
      }
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, resultsPath],
  );
  const update = useCallback(
    (patch: Partial<ProductListParams>) =>
      replaceParams({ ...params, ...patch }),
    [params, replaceParams],
  );
  // "Clear all" keeps the chosen sort: it's a preference, not a filter.
  const clearAll = useCallback(
    () => replaceParams({ sort: params.sort }),
    [params.sort, replaceParams],
  );
  const setQuery = useCallback(
    (q: string | undefined) => update({ q }),
    [update],
  );

  const filtered = hasActiveFilters(params);
  const filterCount =
    (params.category ? 1 : 0) +
    (params.subcategory ? 1 : 0) +
    (params.brand?.length ?? 0) +
    (params.color?.length ?? 0) +
    (params.size?.length ?? 0) +
    (params.minPrice !== undefined || params.maxPrice !== undefined ? 1 : 0) +
    (params.rating ? 1 : 0) +
    (params.inStock ? 1 : 0) +
    (params.onSale ? 1 : 0);

  const filters = (
    <CatalogFilters
      params={params}
      facets={facets.data}
      facetsLoading={facets.isLoading}
      facetsError={facets.isError}
      onRetryFacets={() => void facets.refetch()}
      onChange={update}
    />
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <aside aria-label="Product filters" className="hidden lg:block">
        <div className="glass sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-2xl p-5">
          <h2 className="mb-5 text-base font-semibold">Filters</h2>
          {filters}
        </div>
      </aside>

      <section
        aria-label="Products"
        className="grid min-w-0 content-start gap-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <CatalogSearch value={params.q ?? ""} onCommit={setQuery} />
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-10 flex-1 gap-2 rounded-lg px-4 lg:hidden"
              onClick={() => setSheetOpen(true)}
              aria-haspopup="dialog"
            >
              <SlidersHorizontalIcon aria-hidden />
              Filters
              {filterCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-xs leading-5 text-primary-foreground tabular-nums">
                  {filterCount}
                  <span className="sr-only"> active</span>
                </span>
              )}
            </Button>
            <Label htmlFor="catalog-sort" className="sr-only">
              Sort by
            </Label>
            <NativeSelect
              id="catalog-sort"
              className="flex-1 sm:w-52 sm:flex-none"
              value={params.sort ?? DEFAULT_SORT}
              onChange={(e) => update({ sort: e.target.value as ProductSort })}
            >
              {PRODUCT_SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <ActiveFilters params={params} onChange={update} onClear={clearAll} />

        <ProductResults
          params={params}
          // Only valid while the URL still matches what the server rendered.
          initialPage={initial && initial.key === catalogQueryString(params) ? initial.page : null}
          filtered={filtered}
          onClear={clearAll}
          colorHex={colorHex}
        />
      </section>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Filters"
        side="left"
        footer={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="lg"
              className="h-11 flex-1"
              onClick={clearAll}
              disabled={!filtered}
            >
              Clear all
            </Button>
            <Button
              size="lg"
              className="h-11 flex-1"
              onClick={() => setSheetOpen(false)}
            >
              Show results
            </Button>
          </div>
        }
      >
        {filters}
      </Sheet>
    </div>
  );
}

/**
 * Debounced search box. The draft is local for snappy typing; it's pushed to
 * the URL once typing settles, and re-synced when the URL changes elsewhere
 * (e.g. the header search or a removed chip).
 */
function CatalogSearch({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (q: string | undefined) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  // Adjust state during render (not in an effect) when the URL value changes.
  if (value !== synced) {
    setSynced(value);
    if (draft.trim() !== value) setDraft(value);
  }

  const debounced = useDebouncedValue(draft, 350);
  useEffect(() => {
    // Only commit once the debounce has caught up with the draft, so an
    // external URL change isn't immediately reverted by a stale value.
    if (debounced !== draft) return;
    const next = debounced.trim();
    if (next !== value) onCommit(next || undefined);
  }, [debounced, draft, value, onCommit]);

  return (
    <form
      role="search"
      className="relative flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        const next = draft.trim();
        if (next !== value) onCommit(next || undefined);
      }}
    >
      <Label htmlFor="catalog-search" className="sr-only">
        Search products
      </Label>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        id="catalog-search"
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Search by name, brand or SKU"
        maxLength={80}
        autoComplete="off"
        className="h-10 w-full rounded-lg border border-input bg-white/80 pr-10 pl-9 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 dark:bg-input/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {draft && (
        <button
          type="button"
          onClick={() => {
            setDraft("");
            onCommit(undefined);
          }}
          aria-label="Clear search"
          className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <XIcon className="size-4" aria-hidden />
        </button>
      )}
    </form>
  );
}
