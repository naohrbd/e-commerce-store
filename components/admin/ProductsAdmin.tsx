"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PackageIcon, PlusIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { AdminError, ConfirmModal } from "@/components/admin/AdminStates";
import { AdminPageHeader } from "@/components/admin/ui";
import { ProductFilters } from "@/components/admin/products/ProductFilters";
import { ProductPagination } from "@/components/admin/products/ProductPagination";
import { ProductCardSkeleton, ProductManagerCard } from "@/components/admin/products/ProductManagerCard";
import { URL_DEFAULTS, readFilters, toApiFilters, type PageSize } from "@/components/admin/products/filters";
import { useDeleteProductMutation, useListAdminProductsQuery, useListAttributesQuery } from "@/redux/api/adminApi";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import type { AdminProductListItem } from "@/types";

const FILTER_KEYS = ["q", "category", "subcategory", "brand", "color", "status", "stock", "sort"] as const;

/**
 * Product manager: filterable, paginated cards with per-colour availability
 * toggles, quick pricing edits and publish switches. Every filter, the page
 * and the page size live in the URL so views can be bookmarked and shared.
 */
export function ProductsAdmin() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = readFilters(new URLSearchParams(searchParams.toString()));

  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  function replaceParams(updates: Record<string, string | undefined>, resetPage: boolean) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value && value !== URL_DEFAULTS[key]) next.set(key, value);
      else next.delete(key);
    }
    if (resetPage) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Push the debounced search box into the URL (and back to page 1). Only once the
  // debounce has settled, so a stale value can't undo "Clear all" or back/forward.
  const searchSettled = debouncedSearch === search.trim();
  useEffect(() => {
    const current = searchParams.get("q") ?? "";
    if (!searchSettled || debouncedSearch === current) return;
    const next = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, searchSettled, searchParams, router, pathname]);

  // Follow external URL changes (back/forward, "Clear all") into the search box.
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q);
    if (filters.q !== search.trim()) setSearch(filters.q);
  }

  const attributes = useListAttributesQuery();
  const query = useListAdminProductsQuery(toApiFilters(filters));
  const data = query.data;

  // If a filter change or delete leaves us past the last page, step back to it.
  useEffect(() => {
    if (data && data.pageCount > 0 && filters.page > data.pageCount) {
      const next = new URLSearchParams(searchParams.toString());
      if (data.pageCount > 1) next.set("page", String(data.pageCount));
      else next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }, [data, filters.page, searchParams, router, pathname]);

  const [pendingDelete, setPendingDelete] = useState<AdminProductListItem | null>(null);
  const [deleteProduct, deleteState] = useDeleteProductMutation();
  const dispatch = useAppDispatch();

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteProduct(pendingDelete.id).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Product deleted", description: pendingDelete.name }));
      setPendingDelete(null);
    } catch {
      // Failed mutations are toasted globally.
    }
  }

  const hasFilters =
    Boolean(filters.q || filters.category || filters.brand || filters.color) ||
    filters.status !== "all" ||
    filters.stock !== "all";

  function goToPage(page: number) {
    replaceParams({ page: String(page) }, false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const pagination = data && data.total > 0 && (
    <ProductPagination
      page={filters.page}
      pageCount={data.pageCount}
      pageSize={filters.pageSize}
      total={data.total}
      disabled={query.isFetching}
      onPage={goToPage}
      onPageSize={(size: PageSize) => replaceParams({ pageSize: String(size) }, true)}
    />
  );

  return (
    <div className="grid gap-4">
      <AdminPageHeader
        title="Products"
        description="Manage colours, pricing, stock and visibility. Drafts stay hidden from the storefront."
        actions={
          <Link href="/admin/products/new" className={buttonVariants({ size: "lg" })}>
            <PlusIcon aria-hidden /> Add product
          </Link>
        }
      />

      <ProductFilters
        filters={filters}
        search={search}
        onSearchChange={setSearch}
        attributes={attributes.data}
        onChange={(updates) => replaceParams(updates, true)}
        onClearAll={() => {
          setSearch("");
          replaceParams(Object.fromEntries(FILTER_KEYS.filter((k) => k !== "sort").map((k) => [k, undefined])), true);
        }}
      />

      <div className="flex min-h-5 items-center gap-2 text-sm text-zinc-500" aria-live="polite">
        {query.isFetching && <Spinner className="size-3.5" label="Updating results" />}
        {data && !query.isFetching && (
          <span>
            {data.total === 0
              ? "No products found"
              : `Showing ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)} of ${data.total.toLocaleString()} ${data.total === 1 ? "product" : "products"}`}
          </span>
        )}
      </div>

      {pagination}

      {query.isLoading ? (
        <div className="grid gap-4" role="status" aria-label="Loading products">
          {Array.from({ length: 3 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? (
        <AdminError error={query.error} onRetry={query.refetch} />
      ) : !data || data.items.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center">
          <PackageIcon className="size-8 text-zinc-300" aria-hidden />
          {hasFilters ? (
            <>
              <p className="font-semibold text-zinc-900">No products match these filters</p>
              <p className="text-sm text-zinc-500">Try a different search, or clear the filters.</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-zinc-900">No products yet</p>
              <Link href="/admin/products/new" className={buttonVariants({ size: "lg" })}>
                <PlusIcon aria-hidden /> Add product
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className={query.isFetching ? "grid gap-4 opacity-70 transition-opacity" : "grid gap-4"}>
          {data.items.map((item) => (
            <ProductManagerCard key={item.id} item={item} onDelete={() => setPendingDelete(item)} />
          ))}
        </div>
      )}

      {data && data.total > 0 && data.pageCount > 1 && (
        <ProductPagination
          compact
          page={filters.page}
          pageCount={data.pageCount}
          pageSize={filters.pageSize}
          total={data.total}
          disabled={query.isFetching}
          onPage={goToPage}
          onPageSize={(size: PageSize) => replaceParams({ pageSize: String(size) }, true)}
        />
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete product?"
        description={
          pendingDelete
            ? `"${pendingDelete.name}" and all its variants will be permanently removed. Past orders keep their own snapshot. Consider unpublishing instead.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        pending={deleteState.isLoading}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
