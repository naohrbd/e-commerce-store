import Image from "next/image";
import Link from "next/link";
import { ImageOffIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/products/RatingStars";
import { CardSwatches } from "@/components/products/swatches/CardSwatches";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductBadge, ProductCard as ProductCardData } from "@/types";

export const PRODUCT_BADGES: Record<ProductBadge, { label: string; variant: "new" | "sale" | "bestseller" | "muted" }> = {
  new: { label: "New", variant: "new" },
  sale: { label: "Sale", variant: "sale" },
  bestseller: { label: "Bestseller", variant: "bestseller" },
  out_of_stock: { label: "Sold out", variant: "muted" },
};

/** Default `sizes` matches the catalog grid (2 / 3 / 4 / 5 / 6 columns, full-width site-container). */
const GRID_SIZES = "(min-width: 1920px) 16vw, (min-width: 1536px) 20vw, (min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw";

/**
 * Reusable product tile (catalog grid, related, recently viewed). Hook-free so
 * it renders on the server and inside client lists alike.
 */
export function ProductCard({
  product,
  eager = false,
  sizes = GRID_SIZES,
  className,
  colorHex,
}: {
  product: ProductCardData;
  /**
   * Colour name → hex (catalog facets). Pass it when available on the server
   * so the swatches SSR with real colours; otherwise they hydrate as hatched
   * chips and fill in from the client facets cache.
   */
  colorHex?: Record<string, string>;
  /** Only for the first above-the-fold row (next/image lazy-loads otherwise). */
  eager?: boolean;
  sizes?: string;
  className?: string;
}) {
  const onSale = product.compareAtPrice !== null && product.compareAtPrice > product.minPrice;
  const hasRange = product.colors.length > 1 || product.sizes.length > 1;

  return (
    <article className={cn("surface lift group relative flex flex-col overflow-hidden rounded-2xl", className)}>
      <div className="relative aspect-square overflow-hidden bg-white dark:bg-white/5">
        {product.image ? (
          <Image
            src={product.image.url}
            alt={product.image.alt || product.name}
            fill
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            className={cn(
              "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
              !product.inStock && "opacity-60 grayscale-[40%]",
            )}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOffIcon className="size-8" aria-hidden />
          </div>
        )}
        {product.badges.length > 0 && (
          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {product.badges.map((b) => (
              <Badge key={b} variant={PRODUCT_BADGES[b].variant}>
                {PRODUCT_BADGES[b].label}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <p className="truncate text-xs font-medium tracking-wide text-muted-foreground uppercase">{product.brand}</p>
        <h3 className="line-clamp-2 text-sm leading-snug font-medium sm:text-[15px]">
          {/* Stretched link: the whole card is one tab stop / click target. */}
          <Link
            href={`/products/${product.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/60"
          >
            {product.name}
          </Link>
        </h3>
        <RatingStars value={product.ratingAvg} count={product.ratingCount} />
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-1">
          <span className="text-lg font-bold tracking-tight tabular-nums sm:text-xl">
            {hasRange && <span className="sr-only">From </span>}
            {formatMoney(product.minPrice)}
          </span>
          {onSale && (
            <>
              <s className="text-sm text-muted-foreground tabular-nums">
                <span className="sr-only">Original price </span>
                {formatMoney(product.compareAtPrice!)}
              </s>
              {product.discountPercent > 0 && (
                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  -{product.discountPercent}%
                </span>
              )}
            </>
          )}
        </div>
        <CardSwatches
          colors={product.colors}
          hexes={colorHex ? product.colors.slice(0, 5).map((c) => colorHex[c] ?? null) : undefined}
        />
        <p className={cn("text-xs font-medium", product.inStock ? "text-success" : "text-muted-foreground")}>
          {product.inStock ? "In stock" : "Out of stock"}
        </p>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="surface flex flex-col overflow-hidden rounded-2xl" aria-hidden>
      <Skeleton className="aspect-square rounded-none" />
      <div className="flex flex-col gap-2 p-3 sm:p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-1 h-6 w-2/5" />
      </div>
    </div>
  );
}

/** Grid layout shared by the catalog and its skeletons. */
export const PRODUCT_GRID =
  "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6";

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={PRODUCT_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
