"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { Switch } from "@base-ui/react/switch";
import {
  CheckIcon,
  ExternalLinkIcon,
  ImageIcon,
  MoreHorizontalIcon,
  PencilIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton, Spinner } from "@/components/ui/skeleton";
import { ColorSwatch } from "@/components/common/ColorSwatch";
import { RatingStars } from "@/components/products/RatingStars";
import { Thumb } from "@/components/admin/Thumb";
import { detailToInput } from "@/components/admin/product-form-schema";
import { PricingEditor } from "@/components/admin/products/PricingEditor";
import { LOW_STOCK } from "@/components/admin/products/filters";
import { adminApi, useSetVariantsActiveMutation, useUpdateProductMutation } from "@/redux/api/adminApi";
import { apiErrorCode, apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminProductColor, AdminProductListItem } from "@/types";

/** Optimistic colour state: shown while the request runs and until the list refetch agrees. */
interface Override {
  active: boolean;
  pending: boolean;
}

const textButton =
  "rounded text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 max-lg:inline-flex max-lg:min-h-10 max-lg:items-center";

/** One product in the manager: image, colour availability grid, pricing/stock/publish controls. */
export function ProductManagerCard({ item, onDelete }: { item: AdminProductListItem; onDelete: () => void }) {
  const [setVariantsActive] = useSetVariantsActiveMutation();
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [colorError, setColorError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pricingOpen, setPricingOpen] = useState(false);

  // Drop settled overrides once the refetched list agrees (adjusting state during render).
  const settled = Object.entries(overrides).filter(
    ([name, o]) => !o.pending && item.colors.find((c) => c.name === name)?.active === o.active,
  );
  if (settled.length > 0) {
    setOverrides((prev) => {
      const next = { ...prev };
      for (const [name] of settled) delete next[name];
      return next;
    });
  }

  const colorActive = (c: AdminProductColor) => overrides[c.name]?.active ?? c.active;
  const anyPending = Object.values(overrides).some((o) => o.pending);

  async function toggleColors(colors: AdminProductColor[], isActive: boolean, scope: "one" | "all") {
    const names = colors.map((c) => c.name);
    setColorError(null);
    setOverrides((prev) => {
      const next = { ...prev };
      for (const n of names) next[n] = { active: isActive, pending: true };
      return next;
    });
    try {
      await setVariantsActive(
        scope === "one" ? { id: item.id, color: names[0], isActive } : { id: item.id, isActive },
      ).unwrap();
      setOverrides((prev) => {
        const next = { ...prev };
        for (const n of names) next[n] = { active: isActive, pending: false };
        return next;
      });
      setAnnouncement(
        `${scope === "one" ? names[0] : "All colours"} ${isActive ? "enabled" : "disabled"} for ${item.name}`,
      );
    } catch (error) {
      setOverrides((prev) => {
        const next = { ...prev };
        for (const n of names) delete next[n];
        return next;
      });
      if (apiErrorCode(error) === "last_variants") {
        setColorError(apiErrorMessage(error));
      }
      setAnnouncement(`Couldn't update ${scope === "one" ? names[0] : "colours"}`);
    }
  }

  const activeColors = item.colors.filter(colorActive).length;
  const hasColors = item.colors.length > 0;
  const priceLabel =
    item.variantCount === 0
      ? "—"
      : item.priceMin === item.priceMax
        ? formatMoney(item.priceMin)
        : `${formatMoney(item.priceMin)} – ${formatMoney(item.priceMax)}`;
  const categoryPath = [item.category, item.subcategory].filter(Boolean).join(" › ");
  const headingId = `product-${item.id}-name`;

  return (
    <article aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h2 id={headingId} className="truncate text-sm font-semibold text-zinc-900">
            <Link href={`/admin/products/${item.id}`} className="hover:underline max-lg:inline-block max-lg:py-1">
              {item.name}
            </Link>
          </h2>
          <span className="text-xs text-zinc-500">
            {item.brand}
            {categoryPath && <> · {categoryPath}</>}
          </span>
          {!item.isActive && <Badge variant="secondary">Draft</Badge>}
          {item.isBestseller && <Badge variant="bestseller">Bestseller</Badge>}
        </div>
        <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
          {item.isActive && (
            <a
              href={`/products/${item.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-zinc-600 outline-none hover:text-zinc-900 hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 max-lg:min-h-10"
            >
              View in shop <ExternalLinkIcon className="size-3.5" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          <MoreMenu name={item.name} id={item.id} onDelete={onDelete} />
        </div>
      </header>

      <div className="grid gap-5 p-4 md:grid-cols-[10rem_minmax(0,1fr)_15rem] lg:grid-cols-[11rem_minmax(0,1fr)_16rem]">
        {/* Image + links */}
        <div className="grid grid-cols-[5.5rem_1fr] content-start items-center gap-3 sm:grid-cols-[8rem_1fr] md:grid-cols-1 md:gap-2">
          <Link
            href={`/admin/products/${item.id}`}
            className="block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            aria-label={`Edit ${item.name}`}
          >
            {item.image ? (
              <Thumb src={item.image.url} alt="" className="aspect-square w-full border border-zinc-100" />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-lg border border-dashed border-zinc-200 bg-zinc-50 text-zinc-400">
                <ImageIcon className="size-8" aria-hidden />
              </div>
            )}
          </Link>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <Link href={`/admin/products/${item.id}`} className={cn(textButton, "inline-flex items-center gap-1")}>
              <PencilIcon className="size-3.5" aria-hidden /> Edit details
            </Link>
          </div>
        </div>

        {/* Colours */}
        <div className="grid content-start gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Colours</h3>
            {hasColors && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={textButton}
                  disabled={anyPending || activeColors === item.colors.length}
                  onClick={() => void toggleColors(item.colors, true, "all")}
                >
                  Enable all
                </button>
                <span className="text-zinc-300" aria-hidden>
                  |
                </span>
                <button
                  type="button"
                  className={textButton}
                  disabled={anyPending || activeColors === 0}
                  onClick={() => void toggleColors(item.colors, false, "all")}
                >
                  Disable all
                </button>
              </div>
            )}
          </div>

          {hasColors ? (
            <ul className="flex flex-wrap gap-2.5" aria-label={`Colours of ${item.name}`}>
              {item.colors.map((c) => {
                const active = colorActive(c);
                const pending = overrides[c.name]?.pending ?? false;
                const label = `${c.name}: ${c.variants} ${c.variants === 1 ? "variant" : "variants"}, ${c.stock} in stock — click to ${active ? "disable" : "enable"}`;
                return (
                  <li key={c.name}>
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={label}
                      aria-busy={pending || undefined}
                      title={label}
                      disabled={pending}
                      onClick={() => void toggleColors([c], !active, "one")}
                      className="group relative grid justify-items-center gap-1 rounded-md p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait"
                    >
                      <span className="relative">
                        <ColorSwatch hex={c.hex} name={c.name} size="md" selected={active} muted={!active} />
                        {active && !pending && (
                          <span className="absolute -top-1.5 -right-1.5 flex size-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-white">
                            <CheckIcon className="size-2.5" strokeWidth={3} aria-hidden />
                          </span>
                        )}
                        {pending && (
                          <span className="absolute inset-0 flex items-center justify-center rounded-md bg-white/60">
                            <Spinner className="size-3.5 text-zinc-700" label={`Updating ${c.name}`} />
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "max-w-16 truncate text-[10px] leading-tight",
                          active ? "text-zinc-700" : "text-zinc-400 line-through",
                        )}
                        aria-hidden
                      >
                        {c.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">No colour options</p>
          )}

          {colorError && (
            <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {colorError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-zinc-100 pt-3">
            {item.sizes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-zinc-500">Sizes</span>
                <ul className="flex flex-wrap gap-1" aria-label="Sizes">
                  {item.sizes.map((s) => (
                    <li
                      key={s}
                      className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-zinc-500 tabular-nums">
              <span className="font-medium text-zinc-700">{item.activeVariantCount}</span> of {item.variantCount}{" "}
              {item.variantCount === 1 ? "variant" : "variants"} active
            </p>
          </div>
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </div>

        {/* Price, stock, rating, publish */}
        <div className="grid content-start gap-3 border-t border-zinc-100 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
          <div>
            <p className="text-xs text-zinc-500">Price</p>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold text-zinc-900 tabular-nums">{priceLabel}</p>
              {item.compareAtPrice !== null && <Badge variant="sale">On sale</Badge>}
            </div>
            <button
              type="button"
              className={cn(textButton, "mt-1 inline-flex items-center gap-1")}
              onClick={() => setPricingOpen(true)}
              aria-haspopup="dialog"
            >
              <TagIcon className="size-3.5" aria-hidden /> Edit pricing
            </button>
          </div>

          <div>
            <p className="text-xs text-zinc-500">Stock</p>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                {item.totalStock.toLocaleString()} units
              </p>
              {item.totalStock === 0 ? (
                <Badge variant="destructive">Out of stock</Badge>
              ) : item.totalStock <= LOW_STOCK ? (
                <Badge variant="warning">Low</Badge>
              ) : null}
            </div>
          </div>

          <div>
            <p className="text-xs text-zinc-500">Rating</p>
            <div className="flex items-center gap-1.5">
              <RatingStars value={item.ratingAvg} count={item.ratingCount} />

            </div>
          </div>

          <PublishSwitch item={item} onAnnounce={setAnnouncement} />
        </div>
      </div>

      <PricingEditor
        productId={item.id}
        productName={item.name}
        open={pricingOpen}
        onOpenChange={setPricingOpen}
      />
    </article>
  );
}

function PublishSwitch({ item, onAnnounce }: { item: AdminProductListItem; onAnnounce: (text: string) => void }) {
  const dispatch = useAppDispatch();
  const [fetchProduct] = adminApi.endpoints.getAdminProduct.useLazyQuery();
  const [updateProduct] = useUpdateProductMutation();
  const [pending, setPending] = useState<boolean | null>(null);
  const checked = pending ?? item.isActive;

  /**
   * Sends the full, freshly fetched product rather than `{ isActive }` alone:
   * the patch schema fills omitted fields with defaults, which would wipe data.
   */
  async function toggle(next: boolean) {
    setPending(next);
    try {
      const detail = await fetchProduct(item.id).unwrap();
      await updateProduct({ id: item.id, body: detailToInput(detail, { isActive: next }) }).unwrap();
      dispatch(toastAdded({ kind: "success", title: next ? "Published" : "Moved to drafts", description: item.name }));
      onAnnounce(`${item.name} ${next ? "published" : "moved to drafts"}`);
    } catch {
      // Toasted globally.
      onAnnounce(`Couldn't update ${item.name}`);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2">
      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-zinc-800">
        <Switch.Root
          checked={checked}
          disabled={pending !== null}
          onCheckedChange={(value) => void toggle(value)}
          className="relative flex h-5 w-9 shrink-0 rounded-full bg-zinc-300 p-0.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-emerald-600 data-disabled:opacity-60"
        >
          <Switch.Thumb className="size-4 rounded-full bg-white shadow-sm transition-transform data-checked:translate-x-4" />
        </Switch.Root>
        Published
      </label>
      {pending !== null ? (
        <Spinner className="size-3.5 text-zinc-500" label="Saving" />
      ) : (
        <span className={cn("text-xs", checked ? "text-emerald-700" : "text-zinc-500")}>
          {checked ? "Live" : "Draft"}
        </span>
      )}
    </div>
  );
}

function MoreMenu({ id, name, onDelete }: { id: string; name: string; onDelete: () => void }) {
  const itemClass =
    "flex cursor-default items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-zinc-700 outline-none select-none max-lg:min-h-10 data-highlighted:bg-zinc-100 data-highlighted:text-zinc-900";
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`More actions for ${name}`}
        className="flex size-7 items-center justify-center rounded-md text-zinc-500 outline-none max-lg:size-10 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:ring-3 focus-visible:ring-ring/40 data-popup-open:bg-zinc-200/60"
      >
        <MoreHorizontalIcon className="size-4" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end" className="z-50">
          <Menu.Popup className="w-44 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg transition-[opacity,scale] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.Item className={itemClass} render={<Link href={`/admin/products/${id}`} />}>
              <PencilIcon className="size-4" aria-hidden /> Edit details
            </Menu.Item>
            <Menu.Separator className="my-1 h-px bg-zinc-200" />
            <Menu.Item
              className={cn(itemClass, "text-destructive data-highlighted:bg-red-50 data-highlighted:text-destructive")}
              onClick={onDelete}
            >
              <Trash2Icon className="size-4" aria-hidden /> Delete…
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
      <div className="flex items-center gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="grid gap-5 p-4 md:grid-cols-[10rem_minmax(0,1fr)_15rem] lg:grid-cols-[11rem_minmax(0,1fr)_16rem]">
        <Skeleton className="aspect-square w-full max-w-40" />
        <div className="grid content-start gap-3">
          <Skeleton className="h-3 w-16" />
          <div className="flex flex-wrap gap-2.5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="size-7 rounded-md" />
            ))}
          </div>
          <Skeleton className="h-3 w-40" />
        </div>
        <div className="grid content-start gap-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
    </div>
  );
}
