import { PRODUCT_SORTS, type ProductSort } from "@/lib/shop-config";
import type { ProductListParams } from "@/types";

/**
 * URL <-> ProductListParams. The URL is the single source of truth for the
 * catalog's search/filter/sort state so every result set is shareable.
 * Arrays are comma-separated (`brand=a,b`); prices are integer minor units.
 */

type ReadableParams = Pick<URLSearchParams, "get">;

const ARRAY_KEYS = ["brand", "color", "size"] as const;
export type ArrayFilterKey = (typeof ARRAY_KEYS)[number];

export const SORT_LABELS: Record<ProductSort, string> = {
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  popular: "Most popular",
  rating: "Top rated",
};

export const DEFAULT_SORT: ProductSort = "newest";

function text(sp: ReadableParams, key: string, max: number): string | undefined {
  const value = sp.get(key)?.trim();
  return value ? value.slice(0, max) : undefined;
}

function list(sp: ReadableParams, key: string): string[] | undefined {
  const raw = sp.get(key);
  if (!raw) return undefined;
  // Sorted + de-duplicated so `a,b` and `b,a` share one cache entry.
  const values = [...new Set(raw.split(",").map((v) => v.trim()).filter(Boolean))].sort();
  return values.length ? values : undefined;
}

function nonNegativeInt(sp: ReadableParams, key: string): number | undefined {
  const raw = sp.get(key);
  if (raw === null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : undefined;
}

function flag(sp: ReadableParams, key: string): boolean | undefined {
  const raw = sp.get(key);
  return raw === "true" || raw === "1" ? true : undefined;
}

export function parseCatalogParams(sp: ReadableParams): ProductListParams {
  const params: ProductListParams = {};
  const q = text(sp, "q", 80);
  if (q) params.q = q;
  const category = text(sp, "category", 60);
  if (category) params.category = category;
  const subcategory = category ? text(sp, "subcategory", 60) : undefined;
  if (subcategory) params.subcategory = subcategory;
  for (const key of ARRAY_KEYS) {
    const values = list(sp, key);
    if (values) params[key] = values;
  }
  const minPrice = nonNegativeInt(sp, "minPrice");
  if (minPrice !== undefined) params.minPrice = minPrice;
  const maxPrice = nonNegativeInt(sp, "maxPrice");
  if (maxPrice !== undefined) params.maxPrice = maxPrice;
  const rating = Number(sp.get("rating"));
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) params.rating = rating;
  if (flag(sp, "inStock")) params.inStock = true;
  if (flag(sp, "onSale")) params.onSale = true;
  const sort = sp.get("sort");
  if (sort && sort !== DEFAULT_SORT && (PRODUCT_SORTS as readonly string[]).includes(sort)) {
    params.sort = sort as ProductSort;
  }
  return params;
}

/** Every URL key the catalogue reads, in serialisation order. */
export const CATALOG_PARAM_KEYS = [
  "q",
  "category",
  "subcategory",
  "brand",
  "color",
  "size",
  "minPrice",
  "maxPrice",
  "rating",
  "inStock",
  "onSale",
  "sort",
] as const satisfies readonly (keyof ProductListParams)[];

/** Serialises params to a query string (empty values and the default sort are dropped). */
export function catalogQueryString(params: ProductListParams): string {
  const sp = new URLSearchParams();
  for (const key of CATALOG_PARAM_KEYS) {
    const value = params[key];
    if (value === undefined || value === "" || value === false) continue;
    if (key === "sort" && value === DEFAULT_SORT) continue;
    if (Array.isArray(value)) {
      if (value.length) sp.set(key, value.join(","));
    } else {
      sp.set(key, String(value));
    }
  }
  return sp.toString();
}

/** True when any filter (not sort) narrows the result set. */
export function hasActiveFilters(params: ProductListParams): boolean {
  return Object.entries(params).some(
    ([key, v]) => key !== "sort" && v !== undefined && v !== false && !(Array.isArray(v) && !v.length),
  );
}

/** BDT (major units, as typed by the shopper) -> minor units, or undefined when blank/invalid. */
export function bdtToMinor(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
}

export function minorToBdtInput(minor: number | undefined): string {
  return minor === undefined ? "" : String(minor / 100);
}

/** Drops empty values and joins arrays so URLs stay short and cache keys stable. */
export function toProductSearchParams(params: ProductListParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    if (Array.isArray(value)) {
      if (value.length) out[key] = value.join(",");
    } else {
      out[key] = String(value);
    }
  }
  return out;
}
