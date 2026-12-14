import { z } from "zod";
import {
  DELIVERY_METHODS,
  MAX_QTY_PER_LINE,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PRODUCT_SORTS,
} from "@/lib/shop-config";
import { THEME_IDS } from "@/lib/themes";
import { FEATURE_ICONS, HOME_SECTION_TYPES } from "@/lib/home-sections";

/**
 * Zod schemas shared by forms (client) and route handlers (server).
 * The server re-validates everything — client-side validation is only UX.
 */

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const trimmed = (max: number) => z.string().trim().max(max);
const requiredText = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max);

/** Bangladeshi mobile number, e.g. 01712345678 or +8801712345678. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+?880|0)1[3-9]\d{8}$/, "Enter a valid mobile number (e.g. 017XXXXXXXX)");

// ---------- Auth ----------

export const sessionLoginSchema = z.object({
  idToken: z.string().min(100).max(4096),
});

// ---------- Profile ----------

export const profileUpdateSchema = z.object({
  name: requiredText("Name", 80),
  phone: phoneSchema.or(z.literal("")).optional(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const shippingAddressSchema = z.object({
  fullName: requiredText("Full name", 80),
  phone: phoneSchema,
  line1: requiredText("Address", 160),
  line2: trimmed(160).optional(),
  city: requiredText("City", 60),
  area: trimmed(60).optional(),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Postal code must be 4 digits")
    .or(z.literal(""))
    .optional(),
});
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;

export const addressInputSchema = shippingAddressSchema.extend({
  label: trimmed(30).optional(),
  isDefault: z.boolean().default(false),
});
export type AddressInput = z.input<typeof addressInputSchema>;

// ---------- Catalog ----------

const csv = z
  .string()
  .optional()
  .transform((value) =>
    value
      ? value
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
          .slice(0, 20)
      : undefined,
  );

const optionalInt = z.coerce.number().int().nonnegative().optional();
const flag = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "true" || v === "1"));

/** Parses catalog query-string params (all values arrive as strings). */
export const productListQuerySchema = z.object({
  q: trimmed(80).optional(),
  category: trimmed(60).optional(),
  subcategory: trimmed(60).optional(),
  brand: csv,
  color: csv,
  size: csv,
  minPrice: optionalInt,
  maxPrice: optionalInt,
  rating: z.coerce.number().min(0).max(5).optional(),
  inStock: flag,
  onSale: flag,
  sort: z.enum(PRODUCT_SORTS).default("newest"),
  cursor: z.string().max(400).optional(),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

// ---------- Cart & promotions ----------

export const addCartItemSchema = z.object({
  variantId: objectId,
  quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(MAX_QTY_PER_LINE),
});

export const promoCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Enter a promo code")
    .max(32)
    .regex(/^[a-z0-9_-]+$/i, "Promo codes only contain letters, numbers, - and _")
    .transform((c) => c.toUpperCase()),
});

const deliveryMethodSchema = z.enum(
  Object.keys(DELIVERY_METHODS) as [keyof typeof DELIVERY_METHODS, ...(keyof typeof DELIVERY_METHODS)[]],
);

export const cartQuerySchema = z.object({
  delivery: deliveryMethodSchema.default("standard"),
});

// ---------- Checkout ----------

export const checkoutSchema = z.object({
  /** Client-generated UUID; the same key always yields the same order. */
  idempotencyKey: z.uuid(),
  shippingAddress: shippingAddressSchema,
  deliveryMethod: deliveryMethodSchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: trimmed(500).optional(),
  saveAddress: z.boolean().optional(),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

// ---------- Admin ----------

const imageSchema = z.object({
  url: z.url().max(500),
  alt: trimmed(160).default(""),
});

export const variantInputSchema = z
  .object({
    id: objectId.optional(),
    sku: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9-]+$/i, "SKU may contain letters, numbers and dashes")
      .transform((s) => s.toUpperCase()),
    color: trimmed(30).nullable().default(null),
    size: trimmed(20).nullable().default(null),
    price: z.number().int().positive(),
    compareAtPrice: z.number().int().positive().nullable().default(null),
    stock: z.number().int().min(0).max(1_000_000),
    images: z.array(imageSchema).max(10).default([]),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.compareAtPrice === null || v.compareAtPrice > v.price, {
    message: "Original price must be higher than the sale price",
    path: ["compareAtPrice"],
  });
export type VariantInput = z.input<typeof variantInputSchema>;

export const productInputSchema = z.object({
  name: requiredText("Name", 120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase words separated by dashes")
    .max(140),
  description: z.string().trim().max(5000).default(""),
  brand: requiredText("Brand", 60),
  category: requiredText("Category", 60),
  subcategory: trimmed(60).nullable().default(null),
  tags: z.array(trimmed(30)).max(20).default([]),
  images: z.array(imageSchema).max(12).default([]),
  specifications: z
    .array(z.object({ label: requiredText("Label", 60), value: requiredText("Value", 200) }))
    .max(30)
    .default([]),
  sizeChart: z
    .array(z.object({ size: requiredText("Size", 20), measurements: requiredText("Measurements", 200) }))
    .max(20)
    .nullable()
    .default(null),
  shippingInfo: trimmed(500).nullable().default(null),
  isActive: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1, "Add at least one variant").max(100),
});
export type ProductInput = z.input<typeof productInputSchema>;

/**
 * Partial product update. Zod 4 still applies `.default()` to keys missing
 * under `.partial()`, which would silently reset omitted fields — so after
 * parsing we keep only the keys the client actually sent.
 */
export const productPatchSchema = z
  .record(z.string(), z.unknown())
  .transform((raw, ctx) => {
    const result = productInputSchema.partial().safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) ctx.addIssue({ ...issue, code: "custom", message: issue.message });
      return z.NEVER;
    }
    return Object.fromEntries(
      Object.entries(result.data).filter(([key]) => Object.hasOwn(raw, key)),
    ) as Partial<z.output<typeof productInputSchema>>;
  });

const optionalDate = z.iso.datetime({ offset: true }).nullable().default(null);

export const promotionInputSchema = z
  .object({
    code: promoCodeSchema.shape.code,
    description: trimmed(200).default(""),
    type: z.enum(["percentage", "fixed"]),
    /** Percentage (1–100) or fixed amount in minor units. */
    value: z.number().int().positive(),
    maxDiscount: z.number().int().positive().nullable().default(null),
    minSubtotal: z.number().int().nonnegative().nullable().default(null),
    eligibleProductIds: z.array(objectId).max(200).default([]),
    eligibleCategories: z.array(trimmed(60)).max(50).default([]),
    startsAt: optionalDate,
    endsAt: optionalDate,
    isActive: z.boolean().default(true),
    usageLimit: z.number().int().positive().nullable().default(null),
    perCustomerLimit: z.number().int().positive().nullable().default(null),
  })
  .refine((p) => p.type !== "percentage" || p.value <= 100, {
    message: "Percentage must be between 1 and 100",
    path: ["value"],
  })
  .refine((p) => !p.startsAt || !p.endsAt || new Date(p.startsAt) < new Date(p.endsAt), {
    message: "End date must be after the start date",
    path: ["endsAt"],
  });
export type PromotionInput = z.input<typeof promotionInputSchema>;

export const orderStatusUpdateSchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    note: trimmed(300).optional(),
    /** Receipt / courier / gateway reference recorded with a payment. */
    reference: trimmed(120).optional(),
  })
  .refine((u) => u.status || u.paymentStatus, { message: "Nothing to update" });

export const adminOrderQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  q: trimmed(40).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Catalog attributes (admin) ----------

export const ATTRIBUTE_TYPES = ["brand", "category", "subcategory", "color", "size"] as const;

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-f]{6}$/i, "Use a hex colour like #1e3a8a")
  .transform((h) => h.toLowerCase());

export const attributeInputSchema = z
  .object({
    type: z.enum(ATTRIBUTE_TYPES),
    name: requiredText("Name", 60),
    parentId: objectId.nullable().default(null),
    hex: hexColor.nullable().default(null),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    isActive: z.boolean().default(true),
  })
  .refine((a) => (a.type === "subcategory") === (a.parentId !== null), {
    message: "Subcategories need a parent category (and only subcategories have one)",
    path: ["parentId"],
  })
  .refine((a) => a.type === "color" || a.hex === null, { message: "Only colours have a swatch", path: ["hex"] });
export type AttributeInput = z.input<typeof attributeInputSchema>;

/** Type and parent are fixed after creation; everything else is editable. */
export const attributePatchSchema = z
  .object({
    name: requiredText("Name", 60),
    hex: hexColor.nullable(),
    sortOrder: z.number().int().min(0).max(10_000),
    isActive: z.boolean(),
  })
  .partial();
export type AttributePatch = z.input<typeof attributePatchSchema>;

// ---------- Admin: users & finance ----------

export const adminUserQuerySchema = z.object({
  role: z.enum(["customer", "moderator", "admin"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  q: trimmed(80).optional(),
  cursor: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const adminUserUpdateSchema = z
  .object({
    role: z.enum(["customer", "moderator", "admin"]).optional(),
    disabled: z.boolean().optional(),
  })
  .refine((u) => u.role !== undefined || u.disabled !== undefined, { message: "Nothing to update" });
export type AdminUserUpdate = z.infer<typeof adminUserUpdateSchema>;

/** Date range in shop-local days (YYYY-MM-DD, inclusive). Max ~1 year. */
export const financeRangeSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine((r) => r.from <= r.to, { message: "Start date must be before end date", path: ["from"] })
  // Inclusive day count: from..to spans (diff + 1) days; cap at 366.
  .refine((r) => (Date.parse(r.to) - Date.parse(r.from)) / 86_400_000 + 1 <= 366, {
    message: "Choose a range of one year or less",
    path: ["to"],
  });

export const ledgerQuerySchema = z.object({
  type: z.enum(["payment", "refund"]).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  q: trimmed(40).optional(),
  cursor: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const financeExportSchema = z.object({
  kind: z.enum(["orders", "transactions"]),
  from: z.iso.date(),
  to: z.iso.date(),
});

// ---------- Reviews ----------

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(100, "Keep the title under 100 characters").optional().transform((v) => v || null),
  body: z
    .string()
    .trim()
    .min(10, "Tell others a bit more (at least 10 characters)")
    .max(2000, "Keep it under 2000 characters"),
});
export type ReviewInput = z.input<typeof reviewInputSchema>;

export const reviewListQuerySchema = z.object({
  sort: z.enum(["newest", "highest", "lowest"]).default("newest"),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export const reviewReplySchema = z.object({
  body: z.string().trim().min(2, "Write a reply").max(1500, "Keep the reply under 1500 characters"),
});

export const reviewModerationSchema = z.object({ status: z.enum(["published", "hidden"]) });

export const adminReviewQuerySchema = z.object({
  status: z.enum(["published", "hidden"]).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  replied: z.enum(["yes", "no"]).optional(),
  q: trimmed(80).optional(),
  cursor: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- Analytics ----------

export const pageviewSchema = z.object({
  /** Pathname only — query strings are dropped client-side (they can carry personal data). */
  path: z
    .string()
    .max(300)
    .regex(/^\/[^?#\s]*$/, "Invalid path")
    .refine((p) => !/^\/(admin|api)(\/|$)/.test(p), "Not tracked"),
  referrer: z.string().max(500).optional(),
  utmSource: z.string().trim().max(60).optional(),
});

export const analyticsRangeSchema = financeRangeSchema;

// ---------- Admin: product manager ----------

export const adminProductListQuerySchema = z.object({
  q: trimmed(80).optional(),
  status: z.enum(["all", "active", "draft"]).default("all"),
  category: trimmed(60).optional(),
  subcategory: trimmed(60).optional(),
  brand: trimmed(60).optional(),
  color: trimmed(30).optional(),
  stock: z.enum(["all", "in", "low", "out"]).default("all"),
  sort: z.enum(["updated", "newest", "name", "price_asc", "price_desc", "stock_asc"]).default("updated"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().refine((n) => [10, 25, 50].includes(n), "Page size must be 10, 25 or 50").default(10),
});

/** Turn a colour (or every variant when color is omitted) on/off for one product. */
export const variantStatusSchema = z.object({
  color: z.string().trim().min(1).max(30).optional(),
  isActive: z.boolean(),
});

// ---------- Admin: store design (theme & home page) ----------

export const themeUpdateSchema = z.object({ themeId: z.enum(THEME_IDS) });

/** A site path ("/…", never protocol-relative "//…") or an https URL — so no javascript: or data: links. */
const linkHref = z
  .string()
  .trim()
  .max(300)
  .regex(/^(\/(?!\/)\S*|https:\/\/\S+)$/, "Links must start with / (a page on this site) or https://");
const optionalHref = z.union([z.literal(""), linkHref]).default("");

/**
 * Content images: an image file from this site's /public folder (e.g.
 * "/brand/logo.png"), or an https URL on a host next/image is configured for.
 */
const CONTENT_IMAGE_HOSTS = ["res.cloudinary.com", "images.unsplash.com"];
const SITE_IMAGE_PATH = /^\/(?!\/)[\w\-./]+\.(png|jpe?g|webp|avif|svg|gif)$/i;
const contentImage = z.union(
  [
    z.string().regex(SITE_IMAGE_PATH).refine((p) => !p.includes(".."), "Invalid image path"),
    z
      .url({ protocol: /^https$/, error: "Enter a valid https image URL" })
      .max(500)
      .refine((u) => CONTENT_IMAGE_HOSTS.includes(new URL(u).hostname), "Upload the image, or use a Cloudinary or Unsplash URL"),
  ],
  { error: "Upload the image, or use a Cloudinary or Unsplash URL (or a /path from the site)" },
);
const optionalImage = z.union([z.literal(""), contentImage]).default("");

const ctaSchema = z
  .object({ label: trimmed(30).default(""), href: optionalHref })
  .refine((c) => !c.label || c.href, { message: "Add a link for this button", path: ["href"] });

const sectionTitles = { heading: trimmed(70).default(""), subheading: trimmed(160).default("") };

const slideSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/i, "Invalid slide id"),
  image: z.string().trim().min(1, "Add an image for this slide").pipe(contentImage),
  alt: trimmed(160).default(""),
  eyebrow: trimmed(40).default(""),
  heading: trimmed(80).default(""),
  text: trimmed(200).default(""),
  cta: ctaSchema,
  align: z.enum(["left", "center", "right"]).default("left"),
});

const productShowcase = <T extends "bestsellers" | "new_arrivals" | "on_sale">(type: T) =>
  z.object({
    type: z.literal(type),
    enabled: z.boolean(),
    ...sectionTitles,
    limit: z.number().int().min(4).max(12).default(8),
  });

export const homeSectionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("announcement"),
    enabled: z.boolean(),
    text: trimmed(140).default(""),
    link: ctaSchema,
  }),
  z.object({
    type: z.literal("slider"),
    enabled: z.boolean(),
    autoplay: z.boolean().default(true),
    interval: z.number().int().min(3).max(15).default(6),
    slides: z.array(slideSchema).max(6, "Up to 6 slides").default([]),
  }),
  z.object({
    type: z.literal("hero"),
    enabled: z.boolean(),
    eyebrow: trimmed(40).default(""),
    heading: trimmed(90).default(""),
    text: trimmed(240).default(""),
    primary: ctaSchema,
    secondary: ctaSchema,
    image: optionalImage,
    alt: trimmed(160).default(""),
    layout: z.enum(["split", "overlay"]).default("split"),
  }),
  z.object({
    type: z.literal("features"),
    enabled: z.boolean(),
    items: z
      .array(
        z.object({
          icon: z.enum(FEATURE_ICONS),
          title: z.string().trim().min(1, "Give each highlight a title").max(40),
          text: trimmed(100).default(""),
        }),
      )
      .max(4, "Up to 4 highlights")
      .default([]),
  }),
  z.object({
    type: z.literal("categories"),
    enabled: z.boolean(),
    ...sectionTitles,
    /** Empty = show the biggest categories automatically. */
    items: z
      .array(
        z.object({
          category: z.string().trim().min(1, "Pick a category").max(60),
          label: trimmed(40).default(""),
          image: optionalImage,
        }),
      )
      .max(8, "Up to 8 categories")
      .default([]),
  }),
  productShowcase("bestsellers"),
  productShowcase("new_arrivals"),
  productShowcase("on_sale"),
  z.object({ type: z.literal("catalog"), enabled: z.boolean(), ...sectionTitles }),
]);

export const homeLayoutSchema = z.object({
  sections: z
    .array(homeSectionSchema)
    .max(HOME_SECTION_TYPES.length)
    .refine((s) => new Set(s.map((x) => x.type)).size === s.length, "Each section can only appear once"),
});
export type HomeLayout = z.infer<typeof homeLayoutSchema>;
export type HomeSection = HomeLayout["sections"][number];
export type HomeSectionType = HomeSection["type"];

// ---------- Admin: store profile ----------

const optionalHttps = z
  .union([z.literal(""), z.url({ protocol: /^https$/, error: "Use a full https:// link" }).max(300)])
  .default("");

export const storeProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your store name").max(60),
  tagline: trimmed(80).default(""),
  /** Used as the default meta description (search results and link previews). */
  description: trimmed(300).default(""),
  /** Title for search results and shared links; empty = "Name — Tagline". */
  shareTitle: trimmed(70).default(""),
  /** 1200×630 image for shared links; empty = the generated brand card. */
  shareImageUrl: optionalImage,
  /** Comma-separated search keywords. */
  keywords: trimmed(300).default(""),
  logoUrl: optionalImage,
  iconUrl: optionalImage,
  email: z.union([z.literal(""), z.email("Enter a valid email address").max(120)]).default(""),
  phone: trimmed(40).default(""),
  whatsapp: z
    .union([z.literal(""), z.string().trim().regex(/^\+?[\d\s-]{8,20}$/, "Enter a phone number, e.g. 01712345678")])
    .default(""),
  address: trimmed(240).default(""),
  hours: trimmed(80).default(""),
  /** Trade licence / BIN / VAT registration, printed on invoices. */
  registration: trimmed(80).default(""),
  invoiceNote: trimmed(300).default(""),
  social: z
    .object({
      facebook: optionalHttps,
      instagram: optionalHttps,
      youtube: optionalHttps,
      tiktok: optionalHttps,
    })
    .default({ facebook: "", instagram: "", youtube: "", tiktok: "" }),
});
export type StoreProfile = z.infer<typeof storeProfileSchema>;
