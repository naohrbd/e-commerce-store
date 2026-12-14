import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getCategoryStats } from "@/lib/server/repos/home";
import { cn } from "@/lib/utils";
import type { HomeSection } from "@/lib/validation";

type Props = Extract<HomeSection, { type: "categories" }>;

const AUTO_COUNT = 6;
const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4";
/** Desktop columns follow the tile count, so a few categories still fill the row. */
const LG_COLS: Record<number, string> = {
  1: "lg:grid-cols-3",
  2: "lg:grid-cols-3",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
  7: "lg:grid-cols-4",
  8: "lg:grid-cols-4",
};

/**
 * Category tiles. The admin can pick categories (with an optional image and
 * label); with none picked, the biggest categories show automatically. Tiles
 * without an image use the category's most popular product photo, and
 * categories with no live products are skipped so no tile leads nowhere.
 */
export async function FeaturedCategories({ heading, subheading, items }: Props) {
  const stats = await getCategoryStats();
  const byName = new Map(stats.map((s) => [s.name, s]));
  const tiles = (
    items.length
      ? items.map((item) => ({ ...item, stat: byName.get(item.category) }))
      : stats.slice(0, AUTO_COUNT).map((stat) => ({ category: stat.name, label: "", image: "", stat }))
  ).filter((t) => t.stat);
  if (!tiles.length) return null;

  return (
    <section aria-labelledby="home-categories">
      <SectionHeading id="home-categories" heading={heading || "Shop by category"} subheading={subheading} />
      <ul className={cn(GRID, LG_COLS[tiles.length])}>
        {tiles.map(({ category, label, image, stat }) => {
          const src = image || stat?.image;
          return (
            <li key={category}>
              <Link
                href={`/products?category=${encodeURIComponent(category)}`}
                className="group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-accent p-4 text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                {src && (
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                    className="-z-10 object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                )}
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/15 to-transparent" aria-hidden />
                <span className="text-base font-semibold">{label || category}</span>
                <span className="flex items-center gap-1 text-xs text-white/80">
                  {stat!.products} {stat!.products === 1 ? "product" : "products"}
                  <ArrowRightIcon className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FeaturedCategoriesSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="mb-4 h-7 w-48" />
      <div className={cn(GRID, LG_COLS[AUTO_COUNT])}>
        {Array.from({ length: AUTO_COUNT }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function SectionHeading({ id, heading, subheading }: { id: string; heading: string; subheading?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {heading}
      </h2>
      {subheading && <p className="mt-0.5 text-sm text-muted-foreground">{subheading}</p>}
    </div>
  );
}
