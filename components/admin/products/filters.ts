import type { AdminProductFilters } from "@/redux/api/adminApi";

export type StatusFilter = NonNullable<AdminProductFilters["status"]>;
export type StockFilter = NonNullable<AdminProductFilters["stock"]>;
export type SortOption = NonNullable<AdminProductFilters["sort"]>;
export type PageSize = NonNullable<AdminProductFilters["pageSize"]>;

export const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Published" },
  { value: "draft", label: "Drafts" },
];

export const STOCK_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: "all", label: "All stock" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low (≤5)" },
  { value: "out", label: "Out of stock" },
];

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "updated", label: "Recently updated" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A–Z" },
  { value: "price_asc", label: "Price low → high" },
  { value: "price_desc", label: "Price high → low" },
  { value: "stock_asc", label: "Stock low → high" },
];

export const PAGE_SIZES: PageSize[] = [10, 25, 50];

/** Stock at or below this is flagged "Low" (matches the server's `stock=low` filter). */
export const LOW_STOCK = 5;

/** Fully-resolved filters (defaults applied) read from the URL. */
export interface ResolvedFilters {
  q: string;
  category: string;
  subcategory: string;
  brand: string;
  color: string;
  status: StatusFilter;
  stock: StockFilter;
  sort: SortOption;
  page: number;
  pageSize: PageSize;
}

function oneOf<T extends string>(value: string | null, options: { value: T }[], fallback: T): T {
  return options.some((o) => o.value === value) ? (value as T) : fallback;
}

export function readFilters(params: URLSearchParams): ResolvedFilters {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  return {
    q: params.get("q")?.trim() ?? "",
    category: params.get("category") ?? "",
    // A subcategory only makes sense inside its category.
    subcategory: params.get("category") ? (params.get("subcategory") ?? "") : "",
    brand: params.get("brand") ?? "",
    color: params.get("color") ?? "",
    status: oneOf(params.get("status"), STATUS_OPTIONS, "all"),
    stock: oneOf(params.get("stock"), STOCK_OPTIONS, "all"),
    sort: oneOf(params.get("sort"), SORT_OPTIONS, "updated"),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: (PAGE_SIZES as number[]).includes(pageSize) ? (pageSize as PageSize) : 10,
  };
}

/** API args: drop empty strings and defaults so the cache key stays stable. */
export function toApiFilters(f: ResolvedFilters): AdminProductFilters {
  return {
    q: f.q || undefined,
    category: f.category || undefined,
    subcategory: f.subcategory || undefined,
    brand: f.brand || undefined,
    color: f.color || undefined,
    status: f.status,
    stock: f.stock,
    sort: f.sort,
    page: f.page,
    pageSize: f.pageSize,
  };
}

/** URL keys whose defaults are omitted from the query string. */
export const URL_DEFAULTS: Record<string, string> = {
  status: "all",
  stock: "all",
  sort: "updated",
  page: "1",
  pageSize: "10",
};
