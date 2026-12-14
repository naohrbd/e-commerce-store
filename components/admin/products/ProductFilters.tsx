"use client";

import { useId, useMemo, useState } from "react";
import { ChevronDownIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { ColorFilterSelect } from "@/components/admin/products/ColorFilterSelect";
import {
  SORT_OPTIONS,
  STATUS_OPTIONS,
  STOCK_OPTIONS,
  type ResolvedFilters,
  type SortOption,
  type StatusFilter,
  type StockFilter,
} from "@/components/admin/products/filters";
import type { Attribute } from "@/types";

type FilterKey = "category" | "subcategory" | "brand" | "color" | "status" | "stock" | "q";

const byOrder = (a: Attribute, b: Attribute) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

/** Filter bar for the product manager. Every value lives in the URL; this only renders and reports changes. */
export function ProductFilters({
  filters,
  search,
  onSearchChange,
  attributes,
  onChange,
  onClearAll,
}: {
  filters: ResolvedFilters;
  search: string;
  onSearchChange: (value: string) => void;
  attributes: Attribute[] | undefined;
  /** Set (or clear with "") one or more URL params; the caller resets the page. */
  onChange: (updates: Partial<Record<FilterKey | "sort", string>>) => void;
  onClearAll: () => void;
}) {
  const id = useId();
  const { categories, brands, colors, categoryId } = useMemo(() => {
    const all = attributes ?? [];
    const cats = all.filter((a) => a.type === "category").sort(byOrder);
    return {
      categories: cats,
      brands: all.filter((a) => a.type === "brand").sort(byOrder),
      colors: all
        .filter((a) => a.type === "color")
        .sort(byOrder)
        .map((a) => ({ name: a.name, hex: a.hex })),
      categoryId: cats.find((c) => c.name.toLowerCase() === filters.category.toLowerCase())?.id ?? null,
    };
  }, [attributes, filters.category]);
  const subcategories = useMemo(
    () => (attributes ?? []).filter((a) => a.type === "subcategory" && a.parentId === categoryId).sort(byOrder),
    [attributes, categoryId],
  );
  const colorHex = new Map(colors.map((c) => [c.name, c.hex]));

  const chips: { key: FilterKey; label: React.ReactNode; text: string }[] = [];
  if (filters.q) chips.push({ key: "q", label: <>Search: “{filters.q}”</>, text: `search ${filters.q}` });
  if (filters.category) chips.push({ key: "category", label: filters.category, text: `category ${filters.category}` });
  if (filters.subcategory)
    chips.push({ key: "subcategory", label: filters.subcategory, text: `subcategory ${filters.subcategory}` });
  if (filters.brand) chips.push({ key: "brand", label: filters.brand, text: `brand ${filters.brand}` });
  if (filters.color)
    chips.push({
      key: "color",
      label: (
        <>
          <ColorSwatch hex={colorHex.get(filters.color)} name={filters.color} size="xs" />
          {filters.color}
        </>
      ),
      text: `colour ${filters.color}`,
    });
  if (filters.status !== "all") {
    const label = STATUS_OPTIONS.find((o) => o.value === filters.status)!.label;
    chips.push({ key: "status", label, text: `status ${label}` });
  }
  if (filters.stock !== "all") {
    const label = STOCK_OPTIONS.find((o) => o.value === filters.stock)!.label;
    chips.push({ key: "stock", label, text: `stock ${label}` });
  }

  // Keep a value that's not in attributes (e.g. from an old link) visible in its select.
  const withCurrent = (names: string[], current: string) =>
    current && !names.some((n) => n.toLowerCase() === current.toLowerCase()) ? [current, ...names] : names;

  // On phones the filters fold away so products aren't pushed below the fold.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = chips.filter((c) => c.key !== "q").length;

  const fieldLabel = "text-xs font-medium text-zinc-500";
  const select = "h-9 bg-white";

  return (
    <section aria-label="Product filters" className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs">
      <div className="relative">
        <Label htmlFor={`${id}-q`} className="sr-only">
          Search products
        </Label>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <Input
          id={`${id}-q`}
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name, slug, SKU or brand"
          className="h-9 bg-white pl-9"
        />
      </div>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full justify-between sm:hidden"
        aria-expanded={filtersOpen}
        aria-controls={`${id}-filters`}
        onClick={() => setFiltersOpen((v) => !v)}
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontalIcon aria-hidden /> Filters
          {activeFilters > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{activeFilters}</span>
          )}
        </span>
        <ChevronDownIcon className={cn("transition-transform", filtersOpen && "rotate-180")} aria-hidden />
      </Button>

      <div
        id={`${id}-filters`}
        className={cn(
          "grid gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7",
          !filtersOpen && "max-sm:hidden",
        )}
      >
        <div className="grid gap-1">
          <Label htmlFor={`${id}-category`} className={fieldLabel}>
            Category
          </Label>
          <NativeSelect
            id={`${id}-category`}
            className={select}
            value={filters.category}
            onChange={(e) => onChange({ category: e.target.value, subcategory: "" })}
          >
            <option value="">All categories</option>
            {withCurrent(
              categories.map((c) => c.name),
              filters.category,
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-subcategory`} className={fieldLabel}>
            Subcategory
          </Label>
          <NativeSelect
            id={`${id}-subcategory`}
            className={select}
            value={filters.subcategory}
            disabled={!filters.category}
            title={filters.category ? undefined : "Choose a category first"}
            onChange={(e) => onChange({ subcategory: e.target.value })}
          >
            <option value="">{filters.category ? "All subcategories" : "Choose a category"}</option>
            {withCurrent(
              subcategories.map((c) => c.name),
              filters.subcategory,
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-brand`} className={fieldLabel}>
            Brand
          </Label>
          <NativeSelect
            id={`${id}-brand`}
            className={select}
            value={filters.brand}
            onChange={(e) => onChange({ brand: e.target.value })}
          >
            <option value="">All brands</option>
            {withCurrent(
              brands.map((b) => b.name),
              filters.brand,
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <span id={`${id}-color-label`} className={`${fieldLabel} leading-none`}>
            Colour
          </span>
          <ColorFilterSelect
            labelId={`${id}-color-label`}
            value={filters.color}
            options={colors}
            onChange={(color) => onChange({ color })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-status`} className={fieldLabel}>
            Status
          </Label>
          <NativeSelect
            id={`${id}-status`}
            className={select}
            value={filters.status}
            onChange={(e) => onChange({ status: e.target.value as StatusFilter })}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-stock`} className={fieldLabel}>
            Stock
          </Label>
          <NativeSelect
            id={`${id}-stock`}
            className={select}
            value={filters.stock}
            onChange={(e) => onChange({ stock: e.target.value as StockFilter })}
          >
            {STOCK_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-sort`} className={fieldLabel}>
            Sort by
          </Label>
          <NativeSelect
            id={`${id}-sort`}
            className={select}
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as SortOption })}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
          <span className="text-xs font-medium text-zinc-500">Active filters:</span>
          <ul className="contents">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={() =>
                    chip.key === "q"
                      ? onSearchChange("")
                      : onChange(chip.key === "category" ? { category: "", subcategory: "" } : { [chip.key]: "" })
                  }
                  aria-label={`Remove filter: ${chip.text}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 pr-2 pl-2.5 max-lg:h-9 text-xs font-medium text-zinc-700 outline-none hover:border-zinc-300 hover:bg-zinc-100 focus-visible:ring-3 focus-visible:ring-ring/40"
                >
                  {chip.label}
                  <XIcon className="size-3.5 text-zinc-400" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onClearAll}
            className="ml-1 rounded text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            Clear all
          </button>
        </div>
      )}
    </section>
  );
}
