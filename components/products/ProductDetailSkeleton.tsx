import { PRODUCT_HERO_GRID } from "@/components/products/product-layout";
import { Skeleton } from "@/components/ui/skeleton";

export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" className="pb-10">
      <span className="sr-only" role="status">
        Loading product
      </span>
      <Skeleton className="mb-4 h-4 w-48 sm:mb-6" />
      <div className={PRODUCT_HERO_GRID}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[4.5rem_minmax(0,1fr)] xl:grid-cols-[5.5rem_minmax(0,1fr)] xl:gap-4">
          <div className="grid content-start gap-2.5 p-1 max-sm:hidden">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
            ))}
          </div>
          <Skeleton className="aspect-[4/5] max-sm:-mx-[var(--container-gutter)] max-sm:rounded-none sm:rounded-3xl" />
        </div>
        <div className="grid content-start gap-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-11 w-2/3" />
          <Skeleton className="h-11 w-1/2" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
