import { ProductRow } from "@/components/products/ProductRow";
import { SHOWCASE_LINKS, SECTION_META } from "@/lib/home-sections";
import { getShowcaseProducts } from "@/lib/server/repos/home";
import type { HomeSection } from "@/lib/validation";

type Props = Extract<HomeSection, { type: "bestsellers" | "new_arrivals" | "on_sale" }> & {
  colorHex?: Record<string, string>;
};

/** A row of in-stock products (bestsellers, new arrivals or on sale) with a "View all" link. */
export async function ProductShowcase({ type, heading, subheading, limit, colorHex }: Props) {
  const products = await getShowcaseProducts(type, limit);
  return (
    <ProductRow
      id={`home-${type}`}
      title={heading || SECTION_META[type].label}
      description={subheading || undefined}
      viewAll={{ href: SHOWCASE_LINKS[type] }}
      products={products}
      colorHex={colorHex}
      className=""
    />
  );
}
