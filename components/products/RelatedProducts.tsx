import { ProductRow } from "@/components/products/ProductRow";
import { getFacets, getRelatedProducts } from "@/lib/server/repos/catalog";

/** Server Component: streams in its own Suspense boundary below the fold. */
export async function RelatedProducts({ productId, category }: { productId: string; category: string }) {
  // Both cached; facets supply swatch colours so cards render real colours server-side.
  const [products, facets] = await Promise.all([
    getRelatedProducts(productId, category),
    getFacets().catch(() => null),
  ]);
  return (
    <ProductRow id="related-products" title="You may also like" products={products} colorHex={facets?.colorHex} />
  );
}
