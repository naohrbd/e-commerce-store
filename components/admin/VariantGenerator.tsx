"use client";

import { useState } from "react";
import { WandSparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { TAKA_PATTERN } from "@/components/admin/money";
import { skuCode, type AttributeOption } from "@/components/admin/attribute-options";
import type { VariantFormValues } from "@/components/admin/product-form-schema";

/**
 * Pick colours × sizes and create one variant per combination. Combinations
 * that already exist are skipped, so it's safe to run again after adding a colour.
 */
export function VariantGenerator({
  colors,
  sizes,
  skuPrefix,
  existing,
  onGenerate,
}: {
  colors: AttributeOption[];
  sizes: AttributeOption[];
  skuPrefix: string;
  existing: VariantFormValues[];
  onGenerate: (variants: VariantFormValues[]) => void;
}) {
  const [pickedColors, setPickedColors] = useState<string[]>([]);
  const [pickedSizes, setPickedSizes] = useState<string[]>([]);
  const [prefix, setPrefix] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [error, setError] = useState<string | null>(null);

  const effectivePrefix = (prefix || skuPrefix).toUpperCase().replace(/[^A-Z0-9-]+/g, "").replace(/^-+|-+$/g, "");
  const combos = (pickedColors.length ? pickedColors : [""]).flatMap((c) =>
    (pickedSizes.length ? pickedSizes : [""]).map((s) => ({ color: c, size: s })),
  );
  const fresh = combos.filter(
    ({ color, size }) =>
      (color || size) &&
      !existing.some((v) => v.color.toLowerCase() === color.toLowerCase() && v.size.toLowerCase() === size.toLowerCase()),
  );

  function generate() {
    setError(null);
    if (!effectivePrefix) return setError("Enter a SKU prefix (or a product slug first).");
    if (!TAKA_PATTERN.test(price.trim())) return setError("Enter a base price in taka.");
    if (!/^\d+$/.test(stock.trim())) return setError("Stock must be a whole number.");
    if (fresh.length === 0) return setError("Pick at least one colour or size that isn't already a variant.");
    onGenerate(
      fresh.map(({ color, size }) => ({
        sku: [effectivePrefix, color && skuCode(color), size && skuCode(size)].filter(Boolean).join("-"),
        color,
        size,
        price: price.trim(),
        compareAtPrice: "",
        stock: stock.trim(),
        isActive: true,
        images: [],
      })),
    );
    setPickedColors([]);
    setPickedSizes([]);
  }

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div className="grid gap-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
      <div className="flex items-center gap-2">
        <WandSparklesIcon className="size-4 text-primary" aria-hidden />
        <h3 className="text-sm font-semibold">Generate variants</h3>
      </div>
      <ChipGroup
        legend="Colours"
        swatches
        options={colors}
        picked={pickedColors}
        onToggle={(v) => toggle(pickedColors, setPickedColors, v)}
        empty="No colours yet — add them under Attributes."
      />
      <ChipGroup
        legend="Sizes"
        options={sizes}
        picked={pickedSizes}
        onToggle={(v) => toggle(pickedSizes, setPickedSizes, v)}
        empty="No sizes yet — add them under Attributes."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="SKU prefix" htmlFor="gen-prefix" hint={`e.g. ${effectivePrefix || "TEE"}-BLACK-M`}>
          <Input
            id="gen-prefix"
            className="font-mono uppercase"
            placeholder={skuPrefix || "TEE"}
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
          />
        </Field>
        <Field label="Base price (৳)" htmlFor="gen-price">
          <Input id="gen-price" inputMode="decimal" className="tabular-nums" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Stock each" htmlFor="gen-stock">
          <Input id="gen-stock" inputMode="numeric" className="tabular-nums" value={stock} onChange={(e) => setStock(e.target.value)} />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="lg" onClick={generate} disabled={fresh.length === 0}>
          Add {fresh.length || ""} variant{fresh.length === 1 ? "" : "s"}
        </Button>
        {combos.length > fresh.length && (pickedColors.length > 0 || pickedSizes.length > 0) && (
          <p className="text-xs text-muted-foreground">{combos.length - fresh.length} already exist and will be skipped.</p>
        )}
      </div>
    </div>
  );
}

function ChipGroup({
  legend,
  options,
  picked,
  onToggle,
  empty,
  swatches = false,
}: {
  legend: string;
  /** Show a colour swatch in each chip (colour options). */
  swatches?: boolean;
  options: AttributeOption[];
  picked: string[];
  onToggle: (value: string) => void;
  empty: string;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {options.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const checked = picked.includes(o.value);
            return (
              <label
                key={o.value}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white/80 hover:border-foreground/30",
                )}
              >
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(o.value)} />
                {swatches && (
                  <ColorSwatch
                    hex={o.hex}
                    name={o.value}
                    size="xs"
                    className={checked ? "border-white/60" : undefined}
                  />
                )}
                {o.label}
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
