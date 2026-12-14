"use client";

import { useId, useState } from "react";
import { StarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ColorFilterGrid } from "@/components/products/swatches/ColorFilterGrid";
import { bdtToMinor, minorToBdtInput, type ArrayFilterKey } from "@/components/products/catalog-params";
import { cn } from "@/lib/utils";
import type { CatalogFacets, ProductListParams } from "@/types";

interface FiltersProps {
  params: ProductListParams;
  facets: CatalogFacets | undefined;
  facetsLoading: boolean;
  facetsError: boolean;
  onRetryFacets: () => void;
  onChange: (patch: Partial<ProductListParams>) => void;
}

/**
 * Filter controls. Purely URL-driven: every change calls `onChange`, the URL
 * updates, and the new params flow back in as props (no duplicated state).
 */
export function CatalogFilters({ params, facets, facetsLoading, facetsError, onRetryFacets, onChange }: FiltersProps) {
  const id = useId();
  const category = facets?.categories.find((c) => c.name === params.category);

  const toggle = (key: ArrayFilterKey, value: string) => {
    const current = params[key] ?? [];
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value].sort();
    onChange({ [key]: next.length ? next : undefined });
  };

  if (facetsError && !facets) {
    return (
      <div role="alert" className="grid gap-2 text-sm">
        <p className="text-muted-foreground">Couldn&apos;t load filter options.</p>
        <Button variant="outline" size="lg" onClick={onRetryFacets} className="w-fit">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6" aria-busy={facetsLoading}>
      <FilterGroup title="Category">
        {facetsLoading ? (
          <Skeleton className="h-10" />
        ) : (
          <div className="grid gap-2">
            <Label htmlFor={`${id}-category`} className="sr-only">
              Category
            </Label>
            <NativeSelect
              id={`${id}-category`}
              value={params.category ?? ""}
              onChange={(e) => onChange({ category: e.target.value || undefined, subcategory: undefined })}
            >
              <option value="">All categories</option>
              {facets?.categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
            {category && category.subcategories.length > 0 && (
              <>
                <Label htmlFor={`${id}-subcategory`} className="sr-only">
                  Subcategory
                </Label>
                <NativeSelect
                  id={`${id}-subcategory`}
                  value={params.subcategory ?? ""}
                  onChange={(e) => onChange({ subcategory: e.target.value || undefined })}
                >
                  <option value="">All {category.name.toLowerCase()}</option>
                  {category.subcategories.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </NativeSelect>
              </>
            )}
          </div>
        )}
      </FilterGroup>

      <FilterGroup title="Price (BDT)">
        {/* Remount when the URL changes so the drafts re-sync without effects. */}
        <PriceRange
          key={`${params.minPrice ?? ""}-${params.maxPrice ?? ""}`}
          idPrefix={id}
          min={params.minPrice}
          max={params.maxPrice}
          placeholder={facets?.priceRange}
          onCommit={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
        />
      </FilterGroup>

      <OptionGroup
        title="Brand"
        loading={facetsLoading}
        options={facets?.brands ?? []}
        selected={params.brand}
        onToggle={(v) => toggle("brand", v)}
        layout="list"
      />
      <OptionGroup
        title="Color"
        loading={facetsLoading}
        options={facets?.colors ?? []}
        selected={params.color}
        onToggle={(v) => toggle("color", v)}
        layout="swatches"
        swatches={facets?.colorHex}
      />
      <OptionGroup
        title="Size"
        loading={facetsLoading}
        options={facets?.sizes ?? []}
        selected={params.size}
        onToggle={(v) => toggle("size", v)}
        layout="chips"
      />

      <FilterGroup title="Rating">
        <div className="grid gap-1">
          {[0, 4, 3, 2].map((r) => (
            <label
              key={r}
              className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-muted/70 has-focus-visible:ring-3 has-focus-visible:ring-ring/40"
            >
              <input
                type="radio"
                name={`${id}-rating`}
                className="size-4 accent-primary"
                checked={(params.rating ?? 0) === r}
                onChange={() => onChange({ rating: r || undefined })}
              />
              {r === 0 ? (
                "Any rating"
              ) : (
                <span className="flex items-center gap-1">
                  {r}
                  <StarIcon className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  &amp; up
                </span>
              )}
            </label>
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Availability">
        <div className="grid gap-1">
          <CheckRow
            label="In stock only"
            checked={!!params.inStock}
            onChange={(checked) => onChange({ inStock: checked || undefined })}
          />
          <CheckRow
            label="On sale only"
            checked={!!params.onSale}
            onChange={(checked) => onChange({ onSale: checked || undefined })}
          />
        </div>
      </FilterGroup>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-2.5">
      <legend className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-muted/70 has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
      <input
        type="checkbox"
        className="size-4 rounded accent-primary"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0 truncate">{label}</span>
    </label>
  );
}

function OptionGroup({
  title,
  options,
  selected = [],
  onToggle,
  loading,
  layout,
  swatches,
}: {
  title: string;
  options: string[];
  selected?: string[];
  onToggle: (value: string) => void;
  loading: boolean;
  layout: "list" | "chips" | "swatches";
  /** Colour hex per option (admin-managed) for the `swatches` layout. */
  swatches?: Record<string, string>;
}) {
  // Keep values from a shared URL visible even if they're no longer a facet.
  const all = [...new Set([...options, ...selected])];
  if (!loading && !all.length) return null;

  return (
    <FilterGroup title={title}>
      {loading ? (
        <div className="grid gap-2">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      ) : layout === "swatches" ? (
        <ColorFilterGrid options={all} selected={selected} colorHex={swatches} onToggle={onToggle} />
      ) : layout === "list" ? (
        <CheckList options={all} selected={selected} onToggle={onToggle} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {all.map((o) => {
            const checked = selected.includes(o);
            return (
              <label
                key={o}
                className={cn(
                  "inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-full border px-3 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  checked
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-white/70 hover:border-foreground/30 dark:bg-white/5",
                )}
              >
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(o)} />
                {o}
              </label>
            );
          })}
        </div>
      )}
    </FilterGroup>
  );
}

/** Options shown before "Show more" (selected ones always show). */
const LIST_PREVIEW = 8;

/**
 * Checkbox list without its own scroll area (the filter panel already
 * scrolls): long lists show the first few with a "Show more" toggle.
 */
function CheckList({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const collapsible = options.length > LIST_PREVIEW + 1;
  const visible =
    expanded || !collapsible ? options : options.filter((o, i) => i < LIST_PREVIEW || selected.includes(o));
  const hidden = options.length - visible.length;

  return (
    <div className="grid gap-1">
      <div id={listId} className="grid gap-1">
        {visible.map((o) => (
          <CheckRow key={o} label={o} checked={selected.includes(o)} onChange={() => onToggle(o)} />
        ))}
      </div>
      {collapsible && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={listId}
          className="justify-self-start rounded-md px-1 py-1 text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {expanded ? "Show less" : `Show ${hidden} more`}
        </button>
      )}
    </div>
  );
}

function PriceRange({
  idPrefix,
  min,
  max,
  placeholder,
  onCommit,
}: {
  idPrefix: string;
  min: number | undefined;
  max: number | undefined;
  placeholder: { min: number; max: number } | undefined;
  onCommit: (min: number | undefined, max: number | undefined) => void;
}) {
  const [minDraft, setMinDraft] = useState(minorToBdtInput(min));
  const [maxDraft, setMaxDraft] = useState(minorToBdtInput(max));
  const minMinor = bdtToMinor(minDraft);
  const maxMinor = bdtToMinor(maxDraft);
  const invalid = minMinor !== undefined && maxMinor !== undefined && minMinor > maxMinor;

  const commit = () => {
    if (invalid) return;
    if (minMinor !== min || maxMinor !== max) onCommit(minMinor, maxMinor);
  };

  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      <div className="flex items-end gap-2">
        <div className="grid flex-1 gap-1">
          <Label htmlFor={`${idPrefix}-min`} className="text-xs text-muted-foreground">
            Min
          </Label>
          <Input
            id={`${idPrefix}-min`}
            type="number"
            inputMode="numeric"
            min={0}
            step="any"
            placeholder={placeholder ? String(Math.floor(placeholder.min / 100)) : "0"}
            value={minDraft}
            onChange={(e) => setMinDraft(e.target.value)}
            onBlur={commit}
            aria-invalid={invalid || undefined}
          />
        </div>
        <span aria-hidden className="pb-2.5 text-muted-foreground">
          –
        </span>
        <div className="grid flex-1 gap-1">
          <Label htmlFor={`${idPrefix}-max`} className="text-xs text-muted-foreground">
            Max
          </Label>
          <Input
            id={`${idPrefix}-max`}
            type="number"
            inputMode="numeric"
            min={0}
            step="any"
            placeholder={placeholder ? String(Math.ceil(placeholder.max / 100)) : "Any"}
            value={maxDraft}
            onChange={(e) => setMaxDraft(e.target.value)}
            onBlur={commit}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${idPrefix}-price-error` : undefined}
          />
        </div>
      </div>
      {invalid && (
        <p id={`${idPrefix}-price-error`} role="alert" className="text-xs text-destructive">
          Min price can&apos;t be higher than max price.
        </p>
      )}
      {/* Enter submits; the hidden button keeps implicit submission working. */}
      <button type="submit" className="sr-only">
        Apply price range
      </button>
    </form>
  );
}
