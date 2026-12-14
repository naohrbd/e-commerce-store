"use client";

import { useId, useState } from "react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Spinner } from "@/components/ui/skeleton";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { AdminError } from "@/components/admin/AdminStates";
import { detailToInput } from "@/components/admin/product-form-schema";
import { TAKA_MESSAGE, TAKA_PATTERN, minorToTaka, takaToMinor } from "@/components/admin/money";
import { useGetAdminProductQuery, useUpdateProductMutation } from "@/redux/api/adminApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { useAdminColorHex } from "@/hooks/useColorHex";
import { cn } from "@/lib/utils";
import type { ProductDetail } from "@/types";

/** Modal for editing every variant's price, original price and stock at once. */
export function PricingEditor({
  productId,
  productName,
  open,
  onOpenChange,
}: {
  productId: string;
  productName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Edit pricing & stock"
      description={productName}
      className="w-[min(52rem,calc(100vw-2rem))] bg-white"
    >
      {open && <PricingEditorBody productId={productId} onDone={() => onOpenChange(false)} />}
    </Modal>
  );
}

function PricingEditorBody({ productId, onDone }: { productId: string; onDone: () => void }) {
  // Always edit the latest copy: the save sends the full product back.
  const query = useGetAdminProductQuery(productId, { refetchOnMountOrArgChange: true });
  // Wait for the fresh fetch once; later background refetches (e.g. after saving) mustn't reset the form.
  const [ready, setReady] = useState(false);
  if (!ready && query.data && !query.isFetching) setReady(true);
  if (query.isError && !ready) return <AdminError error={query.error} onRetry={query.refetch} />;
  if (!query.data || !ready) {
    return (
      <div className="flex min-h-40 items-center justify-center text-zinc-500">
        <Spinner className="size-6" label="Loading variants" />
      </div>
    );
  }
  return <PricingForm detail={query.data} onDone={onDone} />;
}

interface Row {
  price: string;
  compareAtPrice: string;
  stock: string;
}

type RowErrors = Partial<Record<keyof Row, string>>;

function validateRow(row: Row): RowErrors {
  const errors: RowErrors = {};
  const price = row.price.trim();
  const original = row.compareAtPrice.trim();
  if (!TAKA_PATTERN.test(price)) errors.price = TAKA_MESSAGE;
  else if (takaToMinor(price) <= 0) errors.price = "Price must be more than 0";
  if (original) {
    if (!TAKA_PATTERN.test(original)) errors.compareAtPrice = TAKA_MESSAGE;
    else if (!errors.price && takaToMinor(original) <= takaToMinor(price))
      errors.compareAtPrice = "Original price must be higher than the price";
  }
  if (!/^\d+$/.test(row.stock.trim())) errors.stock = "Enter a whole number";
  return errors;
}

function PricingForm({ detail, onDone }: { detail: ProductDetail; onDone: () => void }) {
  const id = useId();
  const hexOf = useAdminColorHex();
  const dispatch = useAppDispatch();
  const [updateProduct, updateState] = useUpdateProductMutation();
  const [rows, setRows] = useState<Row[]>(() =>
    detail.variants.map((v) => ({
      price: minorToTaka(v.price),
      compareAtPrice: minorToTaka(v.compareAtPrice),
      stock: String(v.stock),
    })),
  );
  const [bulk, setBulk] = useState<Row>({ price: "", compareAtPrice: "", stock: "" });
  const [submitted, setSubmitted] = useState(false);

  const errors = rows.map(validateRow);
  const hasErrors = errors.some((e) => Object.keys(e).length > 0);

  function setCell(index: number, key: keyof Row, value: string) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  }

  function applyAll(key: keyof Row) {
    const value = bulk[key].trim();
    if (key !== "compareAtPrice" && !value) return;
    setRows((prev) => prev.map((r) => ({ ...r, [key]: value })));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    const base = detailToInput(detail);
    const variants = base.variants.map((v, i) => {
      const row = rows[i]!;
      const original = row.compareAtPrice.trim();
      return {
        ...v,
        price: takaToMinor(row.price.trim()),
        compareAtPrice: original ? takaToMinor(original) : null,
        stock: Number(row.stock.trim()),
      };
    });
    try {
      await updateProduct({ id: detail.id, body: detailToInput(detail, { variants }) }).unwrap();
      dispatch(toastAdded({ kind: "success", title: "Pricing updated", description: detail.name }));
      onDone();
    } catch {
      // Failed mutations are toasted globally.
    }
  }

  if (detail.variants.length === 0) {
    return <p className="text-sm text-zinc-500">This product has no variants yet. Add them from Edit details.</p>;
  }

  const cellInput = "h-8 bg-white px-2 tabular-nums";

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="grid gap-4">
      <fieldset className="grid gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
        <legend className="px-1 text-xs font-semibold text-zinc-600">Apply to all variants</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["price", "Price (৳)", "decimal"],
              ["compareAtPrice", "Original price (৳)", "decimal"],
              ["stock", "Stock", "numeric"],
            ] as const
          ).map(([key, label, mode]) => (
            <div key={key} className="grid gap-1">
              <Label htmlFor={`${id}-bulk-${key}`} className="text-xs text-zinc-500">
                {label}
              </Label>
              <div className="flex gap-1.5">
                <Input
                  id={`${id}-bulk-${key}`}
                  inputMode={mode}
                  value={bulk[key]}
                  onChange={(e) => setBulk((b) => ({ ...b, [key]: e.target.value }))}
                  placeholder={key === "compareAtPrice" ? "Blank clears" : undefined}
                  className={cellInput}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => applyAll(key)}
                  disabled={key !== "compareAtPrice" && !bulk[key].trim()}
                >
                  Apply
                </Button>
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="stack-table w-full text-sm xl:min-w-[40rem]">
          <caption className="sr-only">Variants of {detail.name}</caption>
          <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Variant</th>
              <th scope="col" className="px-3 py-2 font-medium">SKU</th>
              <th scope="col" className="w-32 px-3 py-2 font-medium">Price (৳)</th>
              <th scope="col" className="w-32 px-3 py-2 font-medium">Original (৳)</th>
              <th scope="col" className="w-24 px-3 py-2 font-medium">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {detail.variants.map((v, i) => {
              const row = rows[i]!;
              const err = submitted ? errors[i]! : {};
              const label = [v.color, v.size].filter(Boolean).join(" / ") || v.sku;
              const cell = (key: keyof Row, mode: "decimal" | "numeric") => {
                const errId = `${id}-${i}-${key}-err`;
                return (
                  <td data-label={key === "price" ? "Price (৳)" : key === "stock" ? "Stock" : "Original (৳)"} className="px-3 py-2 align-top">
                    <div className="max-xl:w-36">
                    <Input
                      aria-label={`${key === "price" ? "Price" : key === "stock" ? "Stock" : "Original price"} for ${label}`}
                      inputMode={mode}
                      value={row[key]}
                      onChange={(e) => setCell(i, key, e.target.value)}
                      aria-invalid={Boolean(err[key]) || undefined}
                      aria-describedby={err[key] ? errId : undefined}
                      className={cellInput}
                    />
                    {err[key] && (
                      <p id={errId} className="mt-1 text-[11px] leading-tight text-destructive">
                        {err[key]}
                      </p>
                    )}
                    </div>
                  </td>
                );
              };
              return (
                <tr key={v.id} className={cn(!v.isActive && "bg-zinc-50/60")}>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {v.color && (
                        <ColorSwatch
                          hex={detail.colorSwatches[v.color] ?? hexOf(v.color)}
                          name={v.color}
                          size="sm"
                          muted={!v.isActive}
                        />
                      )}
                      <span className="font-medium text-zinc-800">{v.color ?? "—"}</span>
                      {v.size && (
                        <span className="rounded border border-zinc-200 px-1.5 text-xs text-zinc-600">{v.size}</span>
                      )}
                      {!v.isActive && <span className="text-[11px] text-zinc-400">Disabled</span>}
                    </div>
                  </td>
                  <td data-label="SKU" className="px-3 py-2 font-mono text-xs text-zinc-500">{v.sku}</td>
                  {cell("price", "decimal")}
                  {cell("compareAtPrice", "decimal")}
                  {cell("stock", "numeric")}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {submitted && hasErrors && (
        <p role="alert" className="text-sm text-destructive">
          Fix the highlighted fields before saving.
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="lg" onClick={onDone} disabled={updateState.isLoading}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={updateState.isLoading}>
          {updateState.isLoading ? <Spinner label="Saving" /> : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
