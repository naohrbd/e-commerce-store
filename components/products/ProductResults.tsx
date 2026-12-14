"use client";

import { useEffect, useRef } from "react";
import { PackageSearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { PRODUCT_GRID, ProductCard, ProductCardSkeleton, ProductGridSkeleton } from "@/components/products/ProductCard";
import { useGetProductsInfiniteQuery } from "@/redux/api/catalogApi";
import { cn } from "@/lib/utils";
import type { ProductListParams, ProductListResponse } from "@/types";

/** Cards in the first row(s) load eagerly; the rest lazy-load below the fold. */
const EAGER_COUNT = 4;

/**
 * Infinite product grid. Each param set is its own RTK Query cache entry, so
 * an older (slower) response can never overwrite newer results.
 */
export function ProductResults({
  params,
  filtered,
  onClear,
  initialPage = null,
  colorHex,
}: {
  params: ProductListParams;
  /** Server-rendered first page for these params (SSR / SEO); replaced by live data once fetched. */
  initialPage?: ProductListResponse | null;
  filtered: boolean;
  onClear: () => void;
  /** Colour name → hex for the card swatches (server facets, so SSR matches hydration). */
  colorHex?: Record<string, string>;
}) {
  const {
    data,
    currentData,
    isLoading,
    isFetching,
    isError,
    isFetchNextPageError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useGetProductsInfiniteQuery(params);

  // While a new filter set loads, keep showing the previous results (dimmed)
  // instead of flashing skeletons on every keystroke.
  // Before the first client fetch (incl. hydration), show the server-rendered page
  // so the HTML and the first client render match and nothing flashes.
  const serverRendered = initialPage ? { pages: [initialPage], pageParams: [null] } : undefined;
  const usingServerData = !currentData && !data && Boolean(serverRendered);
  const shown = currentData ?? data ?? serverRendered;
  const stale = !currentData && isFetching && !usingServerData;
  const items = shown?.pages.flatMap((p) => p.items) ?? [];
  const canLoadMore = !stale && hasNextPage && !isFetchingNextPage && !isFetchNextPageError;

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !canLoadMore) return;
    // Re-created after every page settles: if the sentinel is still on
    // screen (tall viewport) the next page loads immediately. The
    // `canLoadMore` guard means a page is never requested twice.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [canLoadMore, fetchNextPage]);

  if (!currentData && isError && !isFetching) {
    return (
      <div role="alert" className="surface grid place-items-center gap-3 rounded-2xl px-6 py-16 text-center">
        <p className="text-lg font-semibold">We couldn&apos;t load products</p>
        <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button size="lg" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!shown && (isLoading || isFetching)) {
    return (
      <div aria-busy="true">
        <span className="sr-only" role="status">
          Loading products
        </span>
        <ProductGridSkeleton count={8} />
      </div>
    );
  }

  if (!items.length && !stale) {
    return (
      <div className="surface grid place-items-center gap-3 rounded-2xl px-6 py-16 text-center">
        <PackageSearchIcon className="size-10 text-muted-foreground" aria-hidden />
        <p className="text-lg font-semibold" role="status">
          {filtered ? "No products match" : "No products yet"}
        </p>
        {filtered && (
          <>
            <p className="max-w-sm text-sm text-muted-foreground">
              Try removing a filter or searching for something more general.
            </p>
            <Button size="lg" variant="outline" onClick={onClear}>
              Clear filters
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <p className="sr-only" role="status" aria-live="polite">
        {stale ? "Updating results" : `${items.length} products shown${hasNextPage ? ", more available" : ""}`}
      </p>
      <ul
        className={cn(PRODUCT_GRID, "transition-opacity", stale && "pointer-events-none opacity-60")}
        aria-busy={stale || isFetchingNextPage}
      >
        {items.map((p, i) => (
          <li key={p.id} className="flex">
            <ProductCard product={p} eager={i < EAGER_COUNT} className="w-full" colorHex={colorHex} />
          </li>
        ))}
        {isFetchingNextPage &&
          Array.from({ length: 4 }, (_, i) => (
            <li key={`skeleton-${i}`} aria-hidden>
              <ProductCardSkeleton />
            </li>
          ))}
      </ul>

      <div ref={sentinel} aria-hidden className="h-px" />

      <div className="flex flex-col items-center gap-3 py-10 text-center">
        {isFetchNextPageError ? (
          <div role="alert" className="grid justify-items-center gap-2">
            <p className="text-sm text-muted-foreground">Couldn&apos;t load more products.</p>
            <Button size="lg" variant="outline" onClick={() => void fetchNextPage()}>
              Retry
            </Button>
          </div>
        ) : isFetchingNextPage ? (
          <Spinner className="size-5 text-primary" label="Loading more products" />
        ) : hasNextPage || (usingServerData && initialPage?.nextCursor) ? (
          // Fallback for keyboard / assistive-tech users and no-IntersectionObserver browsers.
          <Button size="lg" variant="outline" disabled={!canLoadMore} onClick={() => void fetchNextPage()}>
            Load more
          </Button>
        ) : (
          !stale && <p className="text-sm text-muted-foreground">You&apos;ve reached the end.</p>
        )}
      </div>
    </div>
  );
}
