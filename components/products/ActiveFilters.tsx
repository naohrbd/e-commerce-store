"use client";

import { XIcon } from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { ArrayFilterKey } from "@/components/products/catalog-params";
import type { ProductListParams } from "@/types";

interface Chip {
  key: string;
  label: string;
  patch: Partial<ProductListParams>;
}

function chipsFor(params: ProductListParams): Chip[] {
  const chips: Chip[] = [];
  if (params.q) chips.push({ key: "q", label: `“${params.q}”`, patch: { q: undefined } });
  if (params.category) {
    chips.push({ key: "category", label: params.category, patch: { category: undefined, subcategory: undefined } });
  }
  if (params.subcategory) chips.push({ key: "subcategory", label: params.subcategory, patch: { subcategory: undefined } });
  for (const key of ["brand", "color", "size"] as ArrayFilterKey[]) {
    for (const value of params[key] ?? []) {
      const rest = (params[key] ?? []).filter((v) => v !== value);
      chips.push({
        key: `${key}:${value}`,
        label: key === "size" ? `Size ${value}` : value,
        patch: { [key]: rest.length ? rest : undefined },
      });
    }
  }
  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    const label =
      params.minPrice !== undefined && params.maxPrice !== undefined
        ? `${formatMoney(params.minPrice)} – ${formatMoney(params.maxPrice)}`
        : params.minPrice !== undefined
          ? `From ${formatMoney(params.minPrice)}`
          : `Up to ${formatMoney(params.maxPrice!)}`;
    chips.push({ key: "price", label, patch: { minPrice: undefined, maxPrice: undefined } });
  }
  if (params.rating) chips.push({ key: "rating", label: `${params.rating}★ & up`, patch: { rating: undefined } });
  if (params.inStock) chips.push({ key: "inStock", label: "In stock", patch: { inStock: undefined } });
  if (params.onSale) chips.push({ key: "onSale", label: "On sale", patch: { onSale: undefined } });
  return chips;
}

export function ActiveFilters({
  params,
  onChange,
  onClear,
}: {
  params: ProductListParams;
  onChange: (patch: Partial<ProductListParams>) => void;
  onClear: () => void;
}) {
  const chips = chipsFor(params);
  if (!chips.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters" role="group">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onChange(chip.patch)}
          aria-label={`Remove filter: ${chip.label}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 py-1 pr-2 pl-3 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
        >
          <span className="max-w-48 truncate">{chip.label}</span>
          <XIcon className="size-3.5" aria-hidden />
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="min-h-9 rounded-full px-3 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
