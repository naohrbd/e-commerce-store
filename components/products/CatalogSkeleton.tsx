import { Skeleton } from "@/components/ui/skeleton";
import { ProductGridSkeleton } from "@/components/products/ProductCard";

/** Static-shell placeholder for the catalog (mirrors its layout to avoid CLS). */
export function CatalogSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8" aria-busy="true">
      <span className="sr-only" role="status">
        Loading products
      </span>
      <div className="glass hidden h-[32rem] rounded-2xl p-5 lg:grid lg:content-start lg:gap-5">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-24" />
        <Skeleton className="h-16" />
      </div>
      <div className="grid content-start gap-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 sm:w-52" />
        </div>
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
