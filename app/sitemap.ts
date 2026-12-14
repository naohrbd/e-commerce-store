import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { absoluteUrl } from "@/lib/site";
import { listSitemapProducts } from "@/lib/server/repos/catalog";

/**
 * sitemap.xml — the home/catalog page plus every active product (with its main
 * image, which helps Google Images). Rendered at request time so builds don't
 * need the database; the product list itself is cached and refreshed when the
 * catalog changes.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const products = await listSitemapProducts().catch((err) => {
    console.error("[sitemap] couldn't load products", err);
    return [];
  });
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/products"), changeFrequency: "daily", priority: 0.9 },
    ...products.map((p) => ({
      url: absoluteUrl(`/products/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
      ...(p.image ? { images: [p.image] } : {}),
    })),
  ];
}
