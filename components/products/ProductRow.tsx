import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { ProductCard, ProductCardSkeleton } from "@/components/products/ProductCard";
import { cn } from "@/lib/utils";
import type { ProductCard as ProductCardData } from "@/types";

const ROW_ITEM = "w-[44vw] shrink-0 snap-start sm:w-56 lg:w-auto";
const ROW_SIZES = "(min-width: 1024px) 280px, (min-width: 640px) 224px, 44vw";

/**
 * Horizontal, snap-scrolling row on small screens; a 4-column grid on desktop.
 * Used for related products, recently viewed and the home page showcases.
 */
export function ProductRow({
  title,
  description,
  viewAll,
  products,
  id,
  colorHex,
  className = "mt-14",
}: {
  title: string;
  description?: string;
  /** Optional "View all" link shown beside the heading. */
  viewAll?: { href: string; label?: string };
  products: ProductCardData[];
  id: string;
  /** Swatch colours from the server, so cards render real colours in the HTML. */
  colorHex?: Record<string, string>;
  className?: string;
}) {
  if (!products.length) return null;
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 id={id} className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {viewAll && (
          <Link
            href={viewAll.href}
            className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {viewAll.label ?? "View all"}
            <span className="sr-only"> {title.toLowerCase()}</span>
            <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <ul className="container-bleed flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:gap-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 2xl:grid-cols-5 3xl:grid-cols-6">
        {products.map((p) => (
          <li key={p.id} className={ROW_ITEM}>
            <ProductCard product={p} sizes={ROW_SIZES} className="h-full" colorHex={colorHex} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProductRowSkeleton({ title, className = "mt-14" }: { title: string; className?: string }) {
  return (
    <section className={cn(className)} aria-busy="true" aria-label={`Loading ${title.toLowerCase()}`}>
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      <div className="flex gap-3 overflow-hidden sm:gap-4 lg:grid lg:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={ROW_ITEM}>
            <ProductCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}
