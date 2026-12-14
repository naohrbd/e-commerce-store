"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BanknoteIcon, MinusIcon, PackageCheckIcon, PlusIcon, RulerIcon, ShoppingBagIcon, TruckIcon, ZapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/skeleton";
import { ProductGallery } from "@/components/products/ProductGallery";
import { PRODUCT_BADGES } from "@/components/products/ProductCard";
import { PRODUCT_HERO_GRID } from "@/components/products/product-layout";
import { RatingStars } from "@/components/products/RatingStars";
import { ColorOptionPicker } from "@/components/products/swatches/ColorOptionPicker";
import { useAddToCart } from "@/hooks/useAddToCart";
import { formatMoney } from "@/lib/format";
import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, MAX_QTY_PER_LINE } from "@/lib/shop-config";
import { cn } from "@/lib/utils";
import type { ProductDetail, ProductVariant } from "@/types";

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
const LOW_STOCK = 5;

/** Facts from the shop's own delivery and payment rules. */
const PERKS = [
  { icon: BanknoteIcon, title: "Cash on delivery", text: "Pay when it arrives" },
  { icon: TruckIcon, title: "Fast delivery", text: DELIVERY_METHODS.standard.eta },
  { icon: PackageCheckIcon, title: "Free delivery", text: `On orders over ${formatMoney(FREE_SHIPPING_THRESHOLD)}` },
];

function sortSizes(sizes: string[]) {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

const unique = (values: (string | null)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))];

/**
 * The options selected when the page opens: the first in-stock combination in
 * display order, so "Add to cart" works in one click. A sold-out product falls
 * back to its first options, and the page then explains it's out of stock.
 */
function initialSelection(variants: ProductVariant[], colors: string[], sizes: string[]) {
  const colorOptions = colors.length ? colors : [null];
  const sizeOptions = sizes.length ? sizes : [null];
  for (const color of colorOptions) {
    for (const size of sizeOptions) {
      if (variants.some((v) => v.stock > 0 && (!color || v.color === color) && (!size || v.size === size))) {
        return { color, size };
      }
    }
  }
  return { color: colors[0] ?? null, size: sizes[0] ?? null };
}

/**
 * Interactive half of the product page: gallery + variant picker + cart CTAs.
 * Stock is per variant (color + size). Prices shown come from the server;
 * the cart API re-validates price and stock on add — we only send variant + qty.
 */
export function ProductView({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const { addToCart, isAdding } = useAddToCart();
  const variants = product.variants;
  const hasColor = variants.some((v) => v.color);
  const hasSize = variants.some((v) => v.size);
  const colors = unique(variants.map((v) => v.color));
  const sizes = sortSizes(unique(variants.map((v) => v.size)));

  const [color, setColor] = useState<string | null>(() => initialSelection(variants, colors, sizes).color);
  const [size, setSize] = useState<string | null>(() => initialSelection(variants, colors, sizes).size);
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState<"cart" | "buy" | null>(null);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [ctaVisible, setCtaVisible] = useState(true);
  const [nudge, setNudge] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const observer = new IntersectionObserver(([entry]) => setCtaVisible(entry!.isIntersecting));
    observer.observe(cta);
    return () => observer.disconnect();
  }, []);

  const matches = (v: ProductVariant, c: string | null, s: string | null) =>
    (!hasColor || c === null || v.color === c) && (!hasSize || s === null || v.size === s);

  const variant =
    (!hasColor || color) && (!hasSize || size) ? (variants.find((v) => matches(v, color, size)) ?? null) : null;
  const colorInStock = (c: string) => variants.some((v) => v.color === c && matches(v, c, size) && v.stock > 0);
  const sizeInStock = (s: string) => variants.some((v) => v.size === s && matches(v, color, s) && v.stock > 0);

  // Changing one option moves the other to an in-stock choice, so a selection never dead-ends.
  const selectColor = (c: string) => {
    setColor(c);
    if (hasSize && !variants.some((v) => v.color === c && v.size === size && v.stock > 0)) {
      const next = sizes.find((s) => variants.some((v) => v.color === c && v.size === s && v.stock > 0));
      if (next) setSize(next);
    }
  };
  const selectSize = (s: string) => {
    setSize(s);
    if (hasColor && !variants.some((v) => v.color === color && v.size === s && v.stock > 0)) {
      const next = colors.find((c) => variants.some((v) => v.color === c && v.size === s && v.stock > 0));
      if (next) setColor(next);
    }
  };

  const maxQty = variant ? Math.max(1, Math.min(variant.stock, MAX_QTY_PER_LINE)) : MAX_QTY_PER_LINE;
  // Derived clamp (no effect needed) when switching to a variant with less stock.
  const quantity = Math.min(qty, maxQty);
  const inStock = variant ? variant.stock > 0 : product.inStock;

  // Prefer the selected variant's images, then any image set for the chosen color.
  const variantImages =
    (variant?.images.length ? variant.images : null) ??
    (color ? variants.find((v) => v.color === color && v.images.length)?.images : null) ??
    null;
  // The selected option's images lead, followed by the rest of the product's: a
  // variant usually has just one photo, and the shopper should still see them all.
  const images = variantImages
    ? [...variantImages, ...product.images.filter((img) => !variantImages.some((v) => v.url === img.url))]
    : product.images;
  const galleryKey = variantImages ? `v:${variantImages[0]?.url}` : "product";
  // Only the gallery shown on load is the LCP candidate, whichever option is preselected.
  const [initialGalleryKey] = useState(galleryKey);

  const missing = [hasColor && !color && "color", hasSize && !size && "size"].filter(Boolean) as string[];
  const helper = missing.length
    ? `Select a ${missing.join(" and ")} to continue`
    : !variant
      ? "This combination isn't available"
      : variant.stock <= 0
        ? "This option is out of stock"
        : null;
  const canBuy = !helper && !!variant && !isAdding;

  const price = variant?.price ?? product.minPrice;
  const compareAt = variant ? variant.compareAtPrice : product.compareAtPrice;
  const onSale = compareAt !== null && compareAt > price;
  const priceVaries = !variant && new Set(variants.map((v) => v.price)).size > 1;
  // Display-only percentage for the selected variant (the server prices the cart).
  const discount = variant
    ? onSale
      ? Math.round((1 - price / compareAt!) * 100)
      : 0
    : product.discountPercent;

  const lineName = [product.name, [variant?.color, variant?.size].filter(Boolean).join(" / ")]
    .filter(Boolean)
    .join(" — ");

  const add = async (mode: "cart" | "buy") => {
    if (!variant || !canBuy) return;
    setPending(mode);
    try {
      const ok = await addToCart(variant.id, quantity, { name: lineName, openDrawer: mode === "cart" });
      if (ok && mode === "buy") router.push("/checkout");
    } finally {
      setPending(null);
    }
  };

  const stockLabel = variant
    ? variant.stock <= 0
      ? "Out of stock"
      : variant.stock <= LOW_STOCK
        ? `Only ${variant.stock} left in stock`
        : "In stock"
    : product.inStock
      ? "In stock"
      : "Out of stock";
  const lowStock = Boolean(variant && variant.stock > 0 && variant.stock <= LOW_STOCK);

  // Sticky bar on phones: with options still to pick, it leads the shopper to them.
  const stickyAction = () => {
    if (canBuy) return void add("cart");
    if (!missing.length) return;
    optionsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setNudge(true);
    window.setTimeout(() => setNudge(false), 1600);
  };

  return (
    <div className={PRODUCT_HERO_GRID}>
      <ProductGallery
        key={galleryKey}
        images={images}
        name={product.name}
        preloadFirst={galleryKey === initialGalleryKey}
        overlay={
          product.badges.length > 0
            ? product.badges.map((b) => (
                <Badge key={b} variant={PRODUCT_BADGES[b].variant}>
                  {PRODUCT_BADGES[b].label}
                </Badge>
              ))
            : undefined
        }
      />

      <div className="grid content-start gap-5 lg:sticky lg:top-24 lg:self-start">
        <header className="grid gap-2.5">
          <Link
            href={`/products?brand=${encodeURIComponent(product.brand)}`}
            className="w-fit rounded text-xs font-bold tracking-[0.16em] text-primary uppercase outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {product.brand}
          </Link>
          <h1 className="text-[1.75rem] leading-[1.15] font-bold tracking-tight text-balance sm:text-4xl">{product.name}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href="#reviews" className="rounded outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              <RatingStars value={product.ratingAvg} count={product.ratingCount} size="md" />
            </a>
            {variant && <p className="text-xs text-muted-foreground">SKU {variant.sku}</p>}
          </div>
        </header>

        <div className="grid gap-2.5 rounded-2xl bg-accent/70 p-4 sm:p-5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
              {priceVaries && <span className="mr-1.5 text-base font-medium text-muted-foreground">From</span>}
              {formatMoney(price)}
            </p>
            {onSale && (
              <s className="text-base text-muted-foreground tabular-nums sm:text-lg">
                <span className="sr-only">Original price </span>
                {formatMoney(compareAt!)}
              </s>
            )}
            {discount > 0 && (
              <Badge variant="sale" className="text-xs">
                {!variant && priceVaries ? "Up to " : ""}
                {discount}% off
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <p className={cn("inline-flex items-center gap-2 font-medium", !inStock ? "text-destructive" : lowStock ? "text-amber-700" : "text-success")}>
              <span
                className={cn("size-2 rounded-full", !inStock ? "bg-destructive" : lowStock ? "bg-amber-500" : "bg-success")}
                aria-hidden
              />
              {stockLabel}
            </p>
            {onSale && !priceVaries && (
              <p className="font-medium text-foreground/80 tabular-nums">You save {formatMoney(compareAt! - price)}</p>
            )}
          </div>
        </div>

        {(hasColor || hasSize) && (
          <div
            ref={optionsRef}
            className={cn("grid gap-5 rounded-2xl transition-shadow duration-300", nudge && "ring-2 ring-primary ring-offset-8 ring-offset-background")}
          >
            {hasColor && (
              <ColorOptionPicker
                value={color}
                options={colors}
                isAvailable={colorInStock}
                onSelect={selectColor}
                swatches={product.colorSwatches}
              />
            )}

            {hasSize && (
              <OptionPicker
                label="Size"
                value={size}
                options={sizes}
                isAvailable={sizeInStock}
                onSelect={selectSize}
                action={
                  product.sizeChart?.length ? (
                    <button
                      type="button"
                      onClick={() => setSizeChartOpen(true)}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      <RulerIcon className="size-4" aria-hidden />
                      Size chart
                    </button>
                  ) : null
                }
              />
            )}
          </div>
        )}

        <div ref={ctaRef} className="grid gap-2.5">
          <div className="flex gap-2.5">
            <div role="group" aria-label="Quantity" className="flex h-12 shrink-0 items-center rounded-xl border border-border bg-white/70">
              <button
                type="button"
                className="grid h-full w-11 cursor-pointer place-items-center rounded-l-xl hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => setQty(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                <MinusIcon className="size-4" aria-hidden />
              </button>
              <output aria-live="polite" className="w-8 text-center font-semibold tabular-nums">
                {quantity}
              </output>
              <button
                type="button"
                className="grid h-full w-11 cursor-pointer place-items-center rounded-r-xl hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => setQty(Math.min(maxQty, quantity + 1))}
                disabled={quantity >= maxQty || (variant !== null && variant.stock <= 0)}
                aria-label="Increase quantity"
              >
                <PlusIcon className="size-4" aria-hidden />
              </button>
            </div>
            <Button
              size="xl"
              className="min-w-0 flex-1 max-sm:px-3"
              disabled={!canBuy}
              onClick={() => void add("cart")}
              aria-describedby={helper ? "add-to-cart-helper" : undefined}
              aria-busy={pending === "cart"}
            >
              {pending === "cart" ? <Spinner label="Adding to cart" /> : <ShoppingBagIcon aria-hidden />}
              {pending === "cart" ? "Adding…" : "Add to cart"}
            </Button>
          </div>
          <Button
            size="xl"
            variant="outline"
            className="w-full shadow-none hover:shadow-none"
            disabled={!canBuy}
            onClick={() => void add("buy")}
            aria-describedby={helper ? "add-to-cart-helper" : undefined}
            aria-busy={pending === "buy"}
          >
            {pending === "buy" ? <Spinner label="Processing" /> : <ZapIcon aria-hidden />}
            Buy now
          </Button>
          <p
            id="add-to-cart-helper"
            aria-live="polite"
            className={cn("text-sm", helper ? "text-muted-foreground" : "sr-only")}
          >
            {helper}
          </p>
          {variant && quantity >= maxQty && variant.stock > 0 && (
            <p className="text-xs text-muted-foreground">
              Max {maxQty} per order{variant.stock < MAX_QTY_PER_LINE ? " (limited stock)" : ""}.
            </p>
          )}
        </div>

        <ul className="grid gap-2 border-t border-border pt-4 sm:grid-cols-3 sm:gap-3" aria-label="Delivery and payment">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3 sm:flex-col sm:gap-1.5 sm:text-center">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-primary">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="grid text-xs leading-snug">
                <span className="font-semibold">{title}</span>
                <span className="text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Always-reachable purchase bar on phones and tablets, once the main buttons are off screen. */}
      <div
        data-sticky-buy
        inert={ctaVisible}
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.18)] backdrop-blur transition-transform duration-200 lg:hidden",
          ctaVisible ? "translate-y-full" : "translate-y-0",
        )}
      >
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted-foreground">
              {[variant?.color, variant?.size].filter(Boolean).join(" / ") || product.name}
            </p>
            <p className="text-lg leading-tight font-bold tabular-nums">{formatMoney(price)}</p>
          </div>
          <Button
            size="xl"
            className="shrink-0 max-sm:px-4"
            disabled={isAdding || (!canBuy && !missing.length)}
            onClick={stickyAction}
            aria-busy={pending === "cart"}
          >
            {pending === "cart" ? <Spinner label="Adding to cart" /> : canBuy ? <ShoppingBagIcon aria-hidden /> : null}
            {canBuy ? "Add to cart" : missing.length ? `Select ${missing[0]}` : "Out of stock"}
          </Button>
        </div>
      </div>

      {product.sizeChart?.length ? (
        <Modal open={sizeChartOpen} onOpenChange={setSizeChartOpen} title="Size chart" description={product.name}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Size
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Measurements
                  </th>
                </tr>
              </thead>
              <tbody>
                {product.sizeChart.map((row) => (
                  <tr key={row.size} className="border-b border-border/60 last:border-0">
                    <th scope="row" className="py-2 pr-4 font-medium">
                      {row.size}
                    </th>
                    <td className="py-2 text-muted-foreground">{row.measurements}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function OptionPicker({
  label,
  value,
  options,
  isAvailable,
  onSelect,
  action,
}: {
  label: string;
  value: string | null;
  options: string[];
  isAvailable: (option: string) => boolean;
  onSelect: (option: string) => void;
  action?: React.ReactNode;
}) {
  const id = `opt-${label.toLowerCase()}`;

  return (
    <div className="grid gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <p id={id} className="text-sm font-medium">
          {label}
          {value && <span className="font-normal text-muted-foreground">: {value}</span>}
        </p>
        {action}
      </div>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option;
          const available = isAvailable(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              // Unavailable options stay focusable/selectable so shoppers can
              // still switch the *other* option; the CTA explains the state.
              aria-label={available ? option : `${option} (out of stock for this selection)`}
              onClick={() => onSelect(option)}
              className={cn(
                "inline-flex min-h-11 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-all duration-150",
                selected
                  ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25"
                  : "border-border bg-white/70 hover:-translate-y-px hover:border-foreground/40 dark:bg-white/5",
                !available && "text-muted-foreground line-through decoration-1 opacity-60",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
