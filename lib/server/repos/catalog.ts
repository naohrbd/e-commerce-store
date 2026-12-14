import "server-only";
import { ObjectId, type Filter, type Sort } from "mongodb";
import { cacheLife, cacheTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { afterCursor, decodeCursor, encodeCursor } from "@/lib/server/cursor";
import { toProductCard, toProductDetail } from "@/lib/server/serialize";
import { colorHexMap, sizeOrderMap } from "@/lib/server/repos/attributes";
import type { ProductDoc } from "@/lib/server/db-types";
import type { ProductListQuery } from "@/lib/validation";
import type { CatalogFacets, ProductDetail, ProductListResponse } from "@/types";
import type { ProductSort } from "@/lib/shop-config";

export const CATALOG_TAG = "catalog";
export const productTag = (slug: string) => `product:${slug}`;

const SORTS: Record<ProductSort, { field: keyof ProductDoc & string; dir: 1 | -1 }> = {
  newest: { field: "createdAt", dir: -1 },
  price_asc: { field: "minPrice", dir: 1 },
  price_desc: { field: "minPrice", dir: -1 },
  popular: { field: "popularity", dir: -1 },
  rating: { field: "ratingAvg", dir: -1 },
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function buildFilter(q: ProductListQuery): Filter<ProductDoc> {
  const and: Filter<ProductDoc>[] = [{ isActive: true }];

  if (q.q) {
    // Prefix/substring match on name, brand, tags and variant SKUs.
    // For large catalogs, replace with an Atlas Search index.
    const rx = new RegExp(escapeRegex(q.q), "i");
    and.push({ $or: [{ name: rx }, { brand: rx }, { tags: rx }, { skus: rx }] });
  }
  if (q.category) and.push({ category: q.category });
  if (q.subcategory) and.push({ subcategory: q.subcategory });
  if (q.brand?.length) and.push({ brand: { $in: q.brand } });
  if (q.color?.length) and.push({ colors: { $in: q.color } });
  if (q.size?.length) and.push({ sizes: { $in: q.size } });
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    and.push({
      minPrice: {
        ...(q.minPrice !== undefined && { $gte: q.minPrice }),
        ...(q.maxPrice !== undefined && { $lte: q.maxPrice }),
      },
    });
  }
  if (q.rating) and.push({ ratingAvg: { $gte: q.rating } });
  if (q.inStock) and.push({ inStock: true });
  if (q.onSale) and.push({ discountPercent: { $gt: 0 } });

  return { $and: and };
}

export async function listProducts(q: ProductListQuery): Promise<ProductListResponse> {
  const { products } = await collections();
  const { field, dir } = SORTS[q.sort];
  const filter = buildFilter(q);
  const cursor = decodeCursor(q.cursor);
  if (cursor) (filter.$and as Filter<ProductDoc>[]).push(afterCursor(field, dir, cursor) as Filter<ProductDoc>);

  const sort: Sort = { [field]: dir, _id: dir };
  // Fetch one extra row to know whether another page exists.
  const docs = await products.find(filter).sort(sort).limit(q.limit + 1).toArray();
  const hasMore = docs.length > q.limit;
  const page = hasMore ? docs.slice(0, q.limit) : docs;
  const last = page.at(-1);

  return {
    items: page.map(toProductCard),
    nextCursor:
      hasMore && last
        ? encodeCursor({
            v: field === "createdAt" ? last.createdAt.toISOString() : (last[field] as number),
            id: last._id.toHexString(),
          })
        : null,
  };
}

/** Public product detail. Cached; invalidated by admin edits via revalidateTag. */
export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(CATALOG_TAG, productTag(slug));
  // Short lifetime because it carries stock levels; checkout and admin edits
  // also revalidate the tag. Stock is re-checked server-side on add/checkout.
  cacheLife("minutes");

  const { products, variants } = await collections();
  const product = await products.findOne({ slug, isActive: true });
  if (!product) return null;
  const vs = await variants
    .find({ productId: product._id, isActive: true })
    .sort({ price: 1, _id: 1 })
    .toArray();
  return toProductDetail(product, vs, await colorHexMap());
}

export async function getRelatedProducts(productId: string, category: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const { products } = await collections();
  const docs = await products
    .find({ isActive: true, category, _id: { $ne: new ObjectId(productId) } })
    .sort({ popularity: -1, _id: -1 })
    .limit(12)
    .toArray();
  return docs.map(toProductCard);
}

export async function getFacets(): Promise<CatalogFacets> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const { products } = await collections();
  const [colorHex, sizeOrder] = await Promise.all([colorHexMap(), sizeOrderMap()]);
  const [result] = await products
    .aggregate<{
      categories: { _id: string; subcategories: (string | null)[] }[];
      brands: { _id: string }[];
      colors: { _id: string }[];
      sizes: { _id: string }[];
      price: { min: number; max: number }[];
    }>([
      { $match: { isActive: true } },
      {
        $facet: {
          categories: [
            { $group: { _id: "$category", subcategories: { $addToSet: "$subcategory" } } },
            { $sort: { _id: 1 } },
          ],
          brands: [{ $group: { _id: "$brand" } }, { $sort: { _id: 1 } }],
          colors: [{ $unwind: "$colors" }, { $group: { _id: "$colors" } }, { $sort: { _id: 1 } }],
          sizes: [{ $unwind: "$sizes" }, { $group: { _id: "$sizes" } }],
          price: [{ $group: { _id: null, min: { $min: "$minPrice" }, max: { $max: "$minPrice" } } }],
        },
      },
    ])
    .toArray();

  return {
    categories: (result?.categories ?? []).map((c) => ({
      name: c._id,
      subcategories: c.subcategories.filter((s): s is string => Boolean(s)).sort(),
    })),
    brands: (result?.brands ?? []).map((b) => b._id),
    colors: (result?.colors ?? []).map((c) => c._id),
    sizes: sortSizes((result?.sizes ?? []).map((s) => s._id), sizeOrder),
    priceRange: { min: result?.price[0]?.min ?? 0, max: result?.price[0]?.max ?? 0 },
    colorHex,
  };
}

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
function sortSizes(sizes: string[], adminOrder: Map<string, number>) {
  return sizes.sort((a, b) => {
    // Admin-defined order wins (Admin → Attributes → Sizes).
    const oa = adminOrder.get(a);
    const ob = adminOrder.get(b);
    if (oa !== undefined && ob !== undefined && oa !== ob) return oa - ob;
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

/**
 * Recomputes the denormalised fields on a product from its variants.
 * Call after any variant/stock change so listing filters & sorts stay correct.
 */
export async function syncProductAggregates(productId: ObjectId) {
  const { products, variants } = await collections();
  const vs = await variants.find({ productId, isActive: true }).toArray();

  const prices = vs.map((v) => v.price);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const discounted = vs.filter((v) => v.compareAtPrice && v.compareAtPrice > v.price);
  const discountPercent = discounted.length
    ? Math.max(...discounted.map((v) => Math.round((1 - v.price / v.compareAtPrice!) * 100)))
    : 0;
  const cheapestSale = discounted.sort((a, b) => a.price - b.price)[0];

  await products.updateOne(
    { _id: productId },
    {
      $set: {
        minPrice,
        compareAtPrice: cheapestSale?.compareAtPrice ?? null,
        discountPercent,
        colors: [...new Set(vs.map((v) => v.color).filter((c): c is string => Boolean(c)))],
        sizes: [...new Set(vs.map((v) => v.size).filter((s): s is string => Boolean(s)))],
        skus: vs.map((v) => v.sku),
        inStock: vs.some((v) => v.stock > 0),
        updatedAt: new Date(),
      },
    },
  );
}

/** Every active product's slug + last change, for sitemap.xml. */
export async function listSitemapProducts(): Promise<{ slug: string; updatedAt: string; image: string | null }[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");

  const { products } = await collections();
  const docs = await products
    .find({ isActive: true }, { projection: { slug: 1, updatedAt: 1, images: { $slice: 1 } } })
    .sort({ updatedAt: -1 })
    .limit(45_000) // sitemap limit is 50k URLs
    .toArray();
  return docs.map((p) => ({ slug: p.slug, updatedAt: p.updatedAt.toISOString(), image: p.images?.[0]?.url ?? null }));
}
