import "server-only";
import { MongoServerError, ObjectId, type Filter, type Sort } from "mongodb";
import { revalidateTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { conflict, notFound } from "@/lib/server/http";
import { CATALOG_TAG, productTag, syncProductAggregates } from "@/lib/server/repos/catalog";
import { colorHexMap, resolveProductAttributes } from "@/lib/server/repos/attributes";
import type { ProductDoc, VariantDoc } from "@/lib/server/db-types";
import type { adminProductListQuerySchema, productInputSchema } from "@/lib/validation";
import type { AdminProductListItem, AdminProductPage } from "@/types";
import type { z } from "zod";

type ProductInput = z.output<typeof productInputSchema>;

function duplicateKey(err: unknown): never {
  if (err instanceof MongoServerError && err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? "field";
    throw conflict("duplicate", `That ${field} is already in use`);
  }
  throw err;
}

/** Upserts variants by id; variants dropped from the payload are deactivated
 * (not deleted) so cart lines and order snapshots that reference them stay valid. */
async function writeVariants(productId: ObjectId, input: ProductInput["variants"]) {
  const { variants } = await collections();
  const now = new Date();
  const keepIds: ObjectId[] = [];
  for (const v of input) {
    const id = v.id ? new ObjectId(v.id) : new ObjectId();
    keepIds.push(id);
    const fields = { ...v };
    delete fields.id;
    await variants
      .updateOne(
        { _id: id, productId },
        { $set: { ...fields, updatedAt: now }, $setOnInsert: { productId, createdAt: now } },
        { upsert: true },
      )
      .catch(duplicateKey);
  }
  await variants.updateMany(
    { productId, _id: { $nin: keepIds } },
    { $set: { isActive: false, updatedAt: now } },
  );
}

function invalidate(slugs: string[]) {
  for (const slug of slugs) revalidateTag(productTag(slug), "max");
  revalidateTag(CATALOG_TAG, "max");
}

export async function createProduct(rawInput: ProductInput) {
  const { products } = await collections();
  const now = new Date();
  const input = await resolveProductAttributes(rawInput);
  const { variants, ...fields } = input;
  const doc: ProductDoc = {
    _id: new ObjectId(),
    ...fields,
    ratingAvg: 0,
    ratingCount: 0,
    popularity: 0,
    minPrice: 0,
    compareAtPrice: null,
    discountPercent: 0,
    colors: [],
    sizes: [],
    skus: [],
    inStock: false,
    createdAt: now,
    updatedAt: now,
  };
  await products.insertOne(doc).catch(duplicateKey);
  try {
    await writeVariants(doc._id, variants);
  } catch (err) {
    await products.deleteOne({ _id: doc._id }); // don't leave a half-created product
    throw err;
  }
  await syncProductAggregates(doc._id);
  invalidate([doc.slug]);
  return doc._id;
}

export async function updateProduct(id: ObjectId, rawInput: Partial<ProductInput>) {
  const { products, variants: variantsCol } = await collections();
  const existing = await products.findOne({ _id: id });
  if (!existing) throw notFound("Product not found");
  // Include inactive variants' values so a product can keep attributes it already used.
  const current = await variantsCol.find({ productId: id }, { projection: { color: 1, size: 1 } }).toArray();
  const input = await resolveProductAttributes(rawInput, {
    brand: existing.brand,
    category: existing.category,
    subcategory: existing.subcategory,
    colors: current.map((v) => v.color).filter((c): c is string => Boolean(c)),
    sizes: current.map((v) => v.size).filter((s): s is string => Boolean(s)),
  });
  const { variants, ...fields } = input;
  await products.updateOne({ _id: id }, { $set: { ...fields, updatedAt: new Date() } }).catch(duplicateKey);
  if (variants) await writeVariants(id, variants);
  await syncProductAggregates(id);
  invalidate([existing.slug, ...(fields.slug && fields.slug !== existing.slug ? [fields.slug] : [])]);
}

export async function deleteProduct(id: ObjectId) {
  const { products, variants } = await collections();
  const existing = await products.findOne({ _id: id });
  if (!existing) throw notFound("Product not found");
  // Orders keep their own item snapshots, so hard-deleting is safe for history.
  await variants.deleteMany({ productId: id });
  await products.deleteOne({ _id: id });
  invalidate([existing.slug]);
}

export async function getAdminProduct(id: ObjectId) {
  const { products, variants } = await collections();
  const product = await products.findOne({ _id: id });
  if (!product) throw notFound("Product not found");
  const vs: VariantDoc[] = await variants.find({ productId: id }).sort({ isActive: -1, _id: 1 }).toArray();
  return { product, variants: vs };
}

const LOW_STOCK = 5;
const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Admin product manager list: filters, sort, page-based pagination and a
 * per-colour variant summary (with swatch hex) for each product.
 */
export async function listAdminProducts(q: z.output<typeof adminProductListQuerySchema>): Promise<AdminProductPage> {
  const { products } = await collections();
  const filter: Filter<ProductDoc> = {};
  if (q.status !== "all") filter.isActive = q.status === "active";
  if (q.category) filter.category = q.category;
  if (q.subcategory) filter.subcategory = q.subcategory;
  if (q.brand) filter.brand = q.brand;
  if (q.color) filter.colors = q.color;
  if (q.stock === "out") filter.inStock = false;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), "i");
    filter.$or = [{ name: rx }, { slug: rx }, { skus: rx }, { brand: rx }];
  }

  const sort: Sort =
    q.sort === "newest" ? { createdAt: -1, _id: -1 }
    : q.sort === "name" ? { name: 1, _id: 1 }
    : q.sort === "price_asc" ? { minPrice: 1, _id: 1 }
    : q.sort === "price_desc" ? { minPrice: -1, _id: -1 }
    : q.sort === "stock_asc" ? { totalStock: 1, _id: 1 }
    : { updatedAt: -1, _id: -1 };

  const pipeline = [
    { $match: filter },
    // Variant summary (all variants, incl. inactive — this is the admin view).
    {
      $lookup: {
        from: "productVariants",
        localField: "_id",
        foreignField: "productId",
        as: "v",
        pipeline: [{ $project: { color: 1, size: 1, price: 1, compareAtPrice: 1, stock: 1, isActive: 1 } }],
      },
    },
    {
      $set: {
        totalStock: { $sum: { $map: { input: { $filter: { input: "$v", cond: "$$this.isActive" } }, in: "$$this.stock" } } },
      },
    },
    ...(q.stock === "in" ? [{ $match: { totalStock: { $gt: LOW_STOCK } } }] : []),
    ...(q.stock === "low" ? [{ $match: { totalStock: { $gt: 0, $lte: LOW_STOCK } } }] : []),
  ];

  const [result] = await products
    .aggregate<{ rows: (ProductDoc & { v: VariantDoc[]; totalStock: number })[]; total: { n: number }[] }>([
      ...pipeline,
      {
        $facet: {
          rows: [{ $sort: sort }, { $skip: (q.page - 1) * q.pageSize }, { $limit: q.pageSize }],
          total: [{ $count: "n" }],
        },
      },
    ])
    .toArray();

  const hex = await colorHexMap();
  const total = result?.total[0]?.n ?? 0;
  const items: AdminProductListItem[] = (result?.rows ?? []).map((p) => {
    const active = p.v.filter((v) => v.isActive);
    const prices = (active.length ? active : p.v).map((v) => v.price);
    const byColor = new Map<string, { active: boolean; variants: number; stock: number }>();
    for (const v of p.v) {
      if (!v.color) continue;
      const c = byColor.get(v.color) ?? { active: false, variants: 0, stock: 0 };
      c.variants += 1;
      if (v.isActive) {
        c.active = true;
        c.stock += v.stock;
      }
      byColor.set(v.color, c);
    }
    return {
      id: p._id.toHexString(),
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: p.category,
      subcategory: p.subcategory,
      image: p.images[0] ?? null,
      isActive: p.isActive,
      isBestseller: p.isBestseller,
      priceMin: prices.length ? Math.min(...prices) : 0,
      priceMax: prices.length ? Math.max(...prices) : 0,
      compareAtPrice: p.compareAtPrice,
      totalStock: p.totalStock,
      variantCount: p.v.length,
      activeVariantCount: active.length,
      colors: [...byColor.entries()].map(([name, c]) => ({ name, hex: hex[name] ?? null, ...c })),
      sizes: [...new Set(p.v.map((v) => v.size).filter((s): s is string => Boolean(s)))],
      skus: p.skus,
      ratingAvg: p.ratingAvg,
      ratingCount: p.ratingCount,
      updatedAt: p.updatedAt.toISOString(),
    };
  });
  return { items, total, page: q.page, pageSize: q.pageSize, pageCount: Math.max(1, Math.ceil(total / q.pageSize)) };
}

/**
 * Turns a colour's variants (or all variants) on/off. Refuses to leave a
 * PUBLISHED product with no active variants (nothing could be bought).
 */
export async function setVariantsActive(productId: ObjectId, color: string | undefined, isActive: boolean) {
  const { products, variants } = await collections();
  const product = await products.findOne({ _id: productId });
  if (!product) throw notFound("Product not found");
  const scope = { productId, ...(color ? { color } : {}) };
  if ((await variants.countDocuments(scope)) === 0) throw notFound("No variants in that colour");

  if (!isActive && product.isActive) {
    // Turning everything off always leaves none; for one colour, count the others.
    const remaining = color ? await variants.countDocuments({ productId, isActive: true, color: { $ne: color } }) : 0;
    if (remaining === 0) {
      throw conflict("last_variants", "A published product needs at least one active colour. Unpublish it first, or keep one colour on.");
    }
  }
  await variants.updateMany(scope, { $set: { isActive, updatedAt: new Date() } });
  await syncProductAggregates(productId);
  invalidate([product.slug]);
}
