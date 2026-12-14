import { ProductDetailSkeleton } from "@/components/products/ProductDetailSkeleton";

/** Instant navigation fallback while the product segment streams in. */
export default function Loading() {
  return <ProductDetailSkeleton />;
}
