import "server-only";
import { MongoServerError, ObjectId, type AnyBulkWriteOperation } from "mongodb";
import { revalidateTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { badRequest, conflict, notFound } from "@/lib/server/http";
import { CATALOG_TAG, syncProductAggregates } from "@/lib/server/repos/catalog";
import { guessColorHex } from "@/lib/color-hex";
import type { AttributeDoc, AttributeType } from "@/lib/server/db-types";
import type { Attribute } from "@/types";
import type { attributeInputSchema, attributePatchSchema, productInputSchema } from "@/lib/validation";
import type { z } from "zod";

type AttributeInput = z.output<typeof attributeInputSchema>;
type AttributePatch = z.output<typeof attributePatchSchema>;
type ProductInput = Partial<z.output<typeof productInputSchema>>;

const key = (name: string) => name.trim().toLowerCase();

/** Well-known size order so imported sizes sort sensibly (XS < S < M …, 28 < 30 …). */
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "FREE SIZE", "ONE SIZE"];
function defaultSizeOrder(name: string) {
  const i = SIZE_ORDER.indexOf(name.trim().toUpperCase());
  if (i !== -1) return i * 10;
  const n = Number.parseFloat(name);
  return Number.isFinite(n) ? 1000 + Math.round(n * 10) : 5000;
}

function toAttribute(doc: AttributeDoc, usageCount: number): Attribute {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    name: doc.name,
    parentId: doc.parentId?.toHexString() ?? null,
    hex: doc.hex,
    sortOrder: doc.sortOrder,
    isActive: doc.isActive,
    usageCount,
  };
}

function duplicate(err: unknown): never {
  if (err instanceof MongoServerError && err.code === 11000) {
    throw conflict("duplicate", "An attribute with that name already exists");
  }
  throw err;
}

// ---------------------------------------------------------------- usage

/** Counts keyed `${type}:${nameKey}` (subcategories: `subcategory:${category}/${name}`). */
async function usageCounts(): Promise<Map<string, number>> {
  const { products, variants } = await collections();
  const lower = (field: string) => ({ $toLower: field });
  const [brands, categories, subcategories, colors, sizes] = await Promise.all([
    products.aggregate<{ _id: string; n: number }>([{ $group: { _id: lower("$brand"), n: { $sum: 1 } } }]).toArray(),
    products.aggregate<{ _id: string; n: number }>([{ $group: { _id: lower("$category"), n: { $sum: 1 } } }]).toArray(),
    products
      .aggregate<{ _id: string; n: number }>([
        { $match: { subcategory: { $type: "string" } } },
        { $group: { _id: { $concat: [lower("$category"), "/", lower("$subcategory")] }, n: { $sum: 1 } } },
      ])
      .toArray(),
    variants
      .aggregate<{ _id: string; n: number }>([
        { $match: { color: { $type: "string" } } },
        { $group: { _id: lower("$color"), n: { $sum: 1 } } },
      ])
      .toArray(),
    variants
      .aggregate<{ _id: string; n: number }>([
        { $match: { size: { $type: "string" } } },
        { $group: { _id: lower("$size"), n: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const map = new Map<string, number>();
  for (const [type, rows] of [
    ["brand", brands],
    ["category", categories],
    ["subcategory", subcategories],
    ["color", colors],
    ["size", sizes],
  ] as const) {
    for (const r of rows) map.set(`${type}:${r._id}`, r.n);
  }
  return map;
}

function usageKey(doc: AttributeDoc, parents: Map<string, AttributeDoc>) {
  if (doc.type === "subcategory") {
    const parent = doc.parentId ? parents.get(doc.parentId.toHexString()) : undefined;
    return `subcategory:${parent?.nameKey ?? ""}/${doc.nameKey}`;
  }
  return `${doc.type}:${doc.nameKey}`;
}

// ---------------------------------------------------------------- queries

export async function listAttributes(): Promise<Attribute[]> {
  const { attributes } = await collections();
  // First visit on an existing catalog: build the vocabulary from what's there.
  if ((await attributes.estimatedDocumentCount()) === 0) await importFromCatalog();

  const [docs, counts] = await Promise.all([
    attributes.find().sort({ type: 1, sortOrder: 1, nameKey: 1 }).toArray(),
    usageCounts(),
  ]);
  const categories = new Map(docs.filter((d) => d.type === "category").map((d) => [d._id.toHexString(), d]));
  return docs.map((d) => toAttribute(d, counts.get(usageKey(d, categories)) ?? 0));
}

/** Colour swatches for the storefront (public, name → hex). */
export async function colorHexMap(): Promise<Record<string, string>> {
  const { attributes } = await collections();
  const docs = await attributes.find({ type: "color", hex: { $type: "string" } }, { projection: { name: 1, hex: 1 } }).toArray();
  return Object.fromEntries(docs.map((d) => [d.name, d.hex!]));
}

/** Size display order for storefront facets (name → sortOrder). */
export async function sizeOrderMap(): Promise<Map<string, number>> {
  const { attributes } = await collections();
  const docs = await attributes.find({ type: "size" }, { projection: { name: 1, sortOrder: 1 } }).toArray();
  return new Map(docs.map((d) => [d.name, d.sortOrder]));
}

// ---------------------------------------------------------------- mutations

export async function createAttribute(input: AttributeInput): Promise<Attribute> {
  const { attributes } = await collections();
  let parentId: ObjectId | null = null;
  if (input.type === "subcategory") {
    parentId = new ObjectId(input.parentId!);
    const parent = await attributes.findOne({ _id: parentId, type: "category" });
    if (!parent) throw badRequest("Parent category not found");
  }
  const now = new Date();
  const doc: AttributeDoc = {
    _id: new ObjectId(),
    type: input.type,
    name: input.name,
    nameKey: key(input.name),
    parentId,
    hex: input.type === "color" ? (input.hex ?? guessColorHex(input.name)) : null,
    sortOrder: input.type === "size" && input.sortOrder === 0 ? defaultSizeOrder(input.name) : input.sortOrder,
    isActive: input.isActive,
    createdAt: now,
    updatedAt: now,
  };
  await attributes.insertOne(doc).catch(duplicate);
  revalidateTag(CATALOG_TAG, "max");
  return toAttribute(doc, 0);
}

/**
 * Updates an attribute. A rename is cascaded to every product / variant that
 * stores the old name, so the storefront and filters stay consistent.
 */
export async function updateAttribute(id: ObjectId, patch: AttributePatch): Promise<Attribute> {
  const { attributes, products, variants } = await collections();
  const doc = await attributes.findOne({ _id: id });
  if (!doc) throw notFound("Attribute not found");
  if (patch.hex !== undefined && doc.type !== "color" && patch.hex !== null) {
    throw badRequest("Only colours have a swatch");
  }

  const renamed = patch.name !== undefined && patch.name !== doc.name;
  const updated = await attributes
    .findOneAndUpdate(
      { _id: id },
      {
        $set: {
          ...(patch.name !== undefined && { name: patch.name, nameKey: key(patch.name) }),
          ...(patch.hex !== undefined && { hex: patch.hex }),
          ...(patch.sortOrder !== undefined && { sortOrder: patch.sortOrder }),
          ...(patch.isActive !== undefined && { isActive: patch.isActive }),
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    )
    .catch(duplicate);

  if (renamed) {
    const from = doc.name;
    const to = patch.name!;
    const now = new Date();
    switch (doc.type) {
      case "brand":
        await products.updateMany({ brand: from }, { $set: { brand: to, updatedAt: now } });
        break;
      case "category":
        await products.updateMany({ category: from }, { $set: { category: to, updatedAt: now } });
        break;
      case "subcategory": {
        const parent = await attributes.findOne({ _id: doc.parentId! });
        await products.updateMany(
          { category: parent?.name, subcategory: from },
          { $set: { subcategory: to, updatedAt: now } },
        );
        break;
      }
      case "color":
      case "size": {
        const field = doc.type;
        const affected = await variants.distinct("productId", { [field]: from });
        await variants.updateMany({ [field]: from }, { $set: { [field]: to, updatedAt: now } });
        if (field === "size") {
          // Keep size-chart rows in step with the renamed size.
          await products.updateMany(
            { "sizeChart.size": from },
            { $set: { "sizeChart.$[row].size": to } },
            { arrayFilters: [{ "row.size": from }] },
          );
        }
        await Promise.all(affected.map((pid) => syncProductAggregates(pid)));
        break;
      }
    }
  }
  // Names, swatches and size order all surface in storefront facets/pages.
  revalidateTag(CATALOG_TAG, "max");

  const counts = await usageCounts();
  const parents = new Map<string, AttributeDoc>();
  if (updated!.parentId) {
    const p = await attributes.findOne({ _id: updated!.parentId });
    if (p) parents.set(p._id.toHexString(), p);
  }
  return toAttribute(updated!, counts.get(usageKey(updated!, parents)) ?? 0);
}

/** Deleting an attribute that's still in use is refused — deactivate it instead. */
export async function deleteAttribute(id: ObjectId) {
  const { attributes } = await collections();
  const doc = await attributes.findOne({ _id: id });
  if (!doc) throw notFound("Attribute not found");

  if (doc.type === "category" && (await attributes.countDocuments({ type: "subcategory", parentId: id })) > 0) {
    throw conflict("in_use", "Delete or move this category's subcategories first");
  }
  const parents = new Map<string, AttributeDoc>();
  if (doc.parentId) {
    const p = await attributes.findOne({ _id: doc.parentId });
    if (p) parents.set(p._id.toHexString(), p);
  }
  const used = (await usageCounts()).get(usageKey(doc, parents)) ?? 0;
  if (used > 0) {
    const what = doc.type === "color" || doc.type === "size" ? "variant" : "product";
    throw conflict(
      "in_use",
      `“${doc.name}” is used by ${used} ${what}${used === 1 ? "" : "s"}. Reassign them first, or deactivate it to hide it from new products.`,
      { usageCount: used },
    );
  }
  await attributes.deleteOne({ _id: id });
  revalidateTag(CATALOG_TAG, "max");
}

/**
 * Builds missing attributes from values already present on products/variants.
 * Idempotent: existing attributes are never modified.
 */
export async function importFromCatalog(): Promise<{ created: number }> {
  const { attributes, products, variants } = await collections();
  const now = new Date();
  const [brands, categoryPairs, colors, sizes] = await Promise.all([
    products.distinct("brand"),
    products
      .aggregate<{ _id: { category: string; subcategory: string | null } }>([
        { $group: { _id: { category: "$category", subcategory: "$subcategory" } } },
      ])
      .toArray(),
    variants.distinct("color", { color: { $type: "string" } }),
    variants.distinct("size", { size: { $type: "string" } }),
  ]);

  const upsert = (type: AttributeType, name: string, extra: Partial<AttributeDoc> = {}): AnyBulkWriteOperation<AttributeDoc> => ({
    updateOne: {
      filter: { type, parentId: extra.parentId ?? null, nameKey: key(name) },
      update: {
        $setOnInsert: {
          _id: new ObjectId(),
          name: name.trim(),
          hex: null,
          sortOrder: 0,
          isActive: true,
          createdAt: now,
          updatedAt: now,
          ...extra,
          type,
          nameKey: key(name),
          parentId: extra.parentId ?? null,
        },
      },
      upsert: true,
    },
  });

  const categoryNames = [...new Set(categoryPairs.map((p) => p._id.category).filter(Boolean))];
  const first = [
    ...brands.filter(Boolean).map((b) => upsert("brand", b)),
    ...categoryNames.map((c) => upsert("category", c)),
    ...(colors as string[]).map((c) => upsert("color", c, { hex: guessColorHex(c) })),
    ...(sizes as string[]).map((s) => upsert("size", s, { sortOrder: defaultSizeOrder(s) })),
  ];
  let created = 0;
  if (first.length) created += (await attributes.bulkWrite(first, { ordered: false })).upsertedCount;

  // Subcategories need their parent's id, so they go second.
  const cats = await attributes.find({ type: "category" }).toArray();
  const catId = new Map(cats.map((c) => [c.nameKey, c._id]));
  const subs = categoryPairs
    .filter((p) => p._id.subcategory && catId.has(key(p._id.category)))
    .map((p) => upsert("subcategory", p._id.subcategory!, { parentId: catId.get(key(p._id.category))! }));
  if (subs.length) created += (await attributes.bulkWrite(subs, { ordered: false })).upsertedCount;

  return { created };
}

// ---------------------------------------------------------------- product validation

/**
 * Ensures a product payload only uses known attributes, and canonicalises
 * their spelling/case. Inactive attributes are rejected for new usage but a
 * product may keep a value it already had (so deactivating doesn't block edits).
 */
export async function resolveProductAttributes<T extends ProductInput>(
  input: T,
  existing?: { brand: string; category: string; subcategory: string | null; colors: string[]; sizes: string[] },
): Promise<T> {
  const { attributes } = await collections();
  const docs = await attributes.find().toArray();
  if (docs.length === 0) return input; // vocabulary not set up yet — don't block the catalog

  const byType = (type: AttributeType, parentId: ObjectId | null = null) =>
    new Map(
      docs
        .filter((d) => d.type === type && (type !== "subcategory" || d.parentId?.equals(parentId!)))
        .map((d) => [d.nameKey, d]),
    );

  const pick = (type: AttributeType, value: string, kept: string[], label: string, map = byType(type)) => {
    const doc = map.get(key(value));
    if (!doc) throw badRequest(`Unknown ${label} “${value}”. Add it under Admin → Attributes first.`);
    if (!doc.isActive && !kept.some((k) => key(k) === doc.nameKey)) {
      throw badRequest(`${label[0]!.toUpperCase()}${label.slice(1)} “${doc.name}” is inactive.`);
    }
    return doc;
  };

  const out = { ...input };
  if (out.brand !== undefined) out.brand = pick("brand", out.brand, existing ? [existing.brand] : [], "brand").name;
  let category: AttributeDoc | undefined;
  if (out.category !== undefined) {
    category = pick("category", out.category, existing ? [existing.category] : [], "category");
    out.category = category.name;
  } else if (existing) {
    category = byType("category").get(key(existing.category));
  }
  if (out.subcategory) {
    if (!category) throw badRequest("Choose a category before a subcategory");
    out.subcategory = pick(
      "subcategory",
      out.subcategory,
      existing?.subcategory ? [existing.subcategory] : [],
      "subcategory",
      byType("subcategory", category._id),
    ).name;
  }
  if (out.variants) {
    const colors = byType("color");
    const sizes = byType("size");
    out.variants = out.variants.map((v) => ({
      ...v,
      color: v.color ? pick("color", v.color, existing?.colors ?? [], "colour", colors).name : null,
      size: v.size ? pick("size", v.size, existing?.sizes ?? [], "size", sizes).name : null,
    }));
  }
  return out;
}
