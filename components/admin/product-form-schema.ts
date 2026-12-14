import { z } from "zod";
import { productInputSchema, type ProductInput } from "@/lib/validation";
import type { ProductDetail } from "@/types";
import { TAKA_MESSAGE, TAKA_PATTERN, minorToTaka, takaToMinor } from "@/components/admin/money";

/**
 * The editor works with string inputs (prices in taka, comma-separated tags,
 * a size-chart toggle). This schema maps those form values onto the API shape
 * and then pipes into the shared `productInputSchema`, so the server's rules
 * (SKU format, sale-price check, ...) are the ones the form enforces too.
 * Field names are kept identical so piped error paths land on the right input.
 */
const money = z.string().trim().regex(TAKA_PATTERN, TAKA_MESSAGE).transform(takaToMinor);
const optionalMoney = z
  .string()
  .trim()
  .refine((v) => v === "" || TAKA_PATTERN.test(v), TAKA_MESSAGE)
  .transform((v) => (v === "" ? null : takaToMinor(v)));
const stock = z.string().trim().regex(/^\d+$/, "Enter a whole number").transform(Number);
const image = z.object({ url: z.string().trim(), alt: z.string() });

const variantForm = z.object({
  id: z.string().optional(),
  sku: z.string(),
  color: z.string(),
  size: z.string(),
  price: money,
  compareAtPrice: optionalMoney,
  stock,
  isActive: z.boolean(),
  images: z.array(image),
});

const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());
/** Empty image rows (an unused "Add by URL" slot) are dropped rather than failing validation. */
const filledImages = (rows: { url: string; alt: string }[]) => rows.filter((r) => r.url.trim() !== "");

export const productFormSchema = z
  .object({
    name: z.string(),
    slug: z.string(),
    brand: z.string(),
    category: z.string(),
    subcategory: z.string(),
    description: z.string(),
    shippingInfo: z.string(),
    tags: z.string(),
    images: z.array(image),
    specifications: z.array(z.object({ label: z.string(), value: z.string() })),
    hasSizeChart: z.boolean(),
    sizeChart: z.array(z.object({ size: z.string(), measurements: z.string() })),
    isActive: z.boolean(),
    isBestseller: z.boolean(),
    variants: z.array(variantForm),
  })
  .transform(({ hasSizeChart, ...v }): ProductInput => ({
    ...v,
    images: filledImages(v.images),
    subcategory: blankToNull(v.subcategory),
    shippingInfo: blankToNull(v.shippingInfo),
    tags: v.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    sizeChart: hasSizeChart ? v.sizeChart : null,
    variants: v.variants.map((variant) => ({
      ...variant,
      id: variant.id || undefined,
      images: filledImages(variant.images),
      color: blankToNull(variant.color),
      size: blankToNull(variant.size),
    })),
  }))
  .pipe(productInputSchema);

export type ProductFormValues = z.input<typeof productFormSchema>;
export type ProductFormOutput = z.output<typeof productFormSchema>;
export type VariantFormValues = ProductFormValues["variants"][number];

export function emptyVariant(): VariantFormValues {
  return { sku: "", color: "", size: "", price: "", compareAtPrice: "", stock: "0", isActive: true, images: [] };
}

export function emptyProduct(): ProductFormValues {
  return {
    name: "",
    slug: "",
    brand: "",
    category: "",
    subcategory: "",
    description: "",
    shippingInfo: "",
    tags: "",
    images: [{ url: "", alt: "" }],
    specifications: [],
    hasSizeChart: false,
    sizeChart: [],
    isActive: false,
    isBestseller: false,
    variants: [emptyVariant()],
  };
}

export function detailToFormValues(p: ProductDetail): ProductFormValues {
  return {
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    category: p.category,
    subcategory: p.subcategory ?? "",
    description: p.description,
    shippingInfo: p.shippingInfo ?? "",
    tags: p.tags.join(", "),
    images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
    specifications: p.specifications.map((s) => ({ label: s.label, value: s.value })),
    hasSizeChart: p.sizeChart !== null,
    sizeChart: (p.sizeChart ?? []).map((r) => ({ size: r.size, measurements: r.measurements })),
    isActive: p.isActive,
    isBestseller: p.isBestseller,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color ?? "",
      size: v.size ?? "",
      price: minorToTaka(v.price),
      compareAtPrice: minorToTaka(v.compareAtPrice),
      stock: String(v.stock),
      isActive: v.isActive,
      images: v.images.map((i) => ({ url: i.url, alt: i.alt })),
    })),
  };
}

/**
 * Full API payload rebuilt from a product detail. Used for quick actions
 * (publish/unpublish) so a PATCH never relies on server-side defaults for
 * fields it didn't mean to touch.
 */
export function detailToInput(p: ProductDetail, overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    name: p.name,
    slug: p.slug,
    description: p.description,
    brand: p.brand,
    category: p.category,
    subcategory: p.subcategory,
    tags: p.tags,
    images: p.images,
    specifications: p.specifications,
    sizeChart: p.sizeChart,
    shippingInfo: p.shippingInfo,
    isActive: p.isActive,
    isBestseller: p.isBestseller,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      stock: v.stock,
      images: v.images,
      isActive: v.isActive,
    })),
    ...overrides,
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}
