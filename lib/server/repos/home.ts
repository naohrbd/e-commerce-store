import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { CATALOG_TAG, listProducts } from "@/lib/server/repos/catalog";
import { productListQuerySchema } from "@/lib/validation";
import type { ProductCard } from "@/types";

export type ShowcaseKind = "bestsellers" | "new_arrivals" | "on_sale";

const SHOWCASE_QUERY: Record<ShowcaseKind, Record<string, string>> = {
  bestsellers: { sort: "popular" },
  new_arrivals: { sort: "newest" },
  on_sale: { sort: "popular", onSale: "1" },
};

/** In-stock products for a home page showcase row. */
export async function getShowcaseProducts(kind: ShowcaseKind, limit: number): Promise<ProductCard[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const query = productListQuerySchema.parse({ ...SHOWCASE_QUERY[kind], inStock: "1", limit: String(limit) });
  return (await listProducts(query)).items;
}

export interface CategoryStat {
  name: string;
  products: number;
  /** Main image of the category's most popular product (fallback tile image). */
  image: string | null;
}

/** Every category with live products, biggest first. */
export async function getCategoryStats(): Promise<CategoryStat[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const { products } = await collections();
  const rows = await products
    .aggregate<{ _id: string; products: number; image: string | null }>([
      { $match: { isActive: true } },
      { $sort: { popularity: -1, _id: 1 } },
      {
        $group: {
          _id: "$category",
          products: { $sum: 1 },
          image: { $first: { $ifNull: [{ $arrayElemAt: ["$images.url", 0] }, null] } },
        },
      },
      { $sort: { products: -1, _id: 1 } },
    ])
    .toArray();
  return rows.map((r) => ({ name: r._id, products: r.products, image: r.image }));
}
