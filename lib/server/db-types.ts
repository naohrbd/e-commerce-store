import "server-only";
import type { ObjectId } from "mongodb";
import type { DeliveryMethod, OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/shop-config";
import type { ProductImage, Role, ShippingAddress } from "@/types";

/** MongoDB document shapes. Money is integer minor units throughout. */

export interface AddressDoc extends ShippingAddress {
  id: string;
  label?: string;
  isDefault: boolean;
}

export interface UserDoc {
  _id: ObjectId;
  firebaseUid: string;
  email: string;
  name: string;
  /** Profile photo from Google, refreshed on each sign-in. */
  photoURL: string | null;
  phone: string | null;
  addresses: AddressDoc[];
  role: Role;
  disabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date;
}

export interface SessionDoc {
  _id: ObjectId;
  userId: ObjectId;
  /** SHA-256 of the current refresh-token secret. The raw secret is never stored. */
  tokenHash: string;
  /** Hash of the previous secret, accepted only within the rotation grace window. */
  prevTokenHash: string | null;
  rotatedAt: Date | null;
  createdAt: Date;
  lastUsedAt: Date;
  /** Sliding expiry — pushed forward on every refresh. */
  idleExpiresAt: Date;
  /** Hard cap; the session can never outlive this. TTL-indexed. */
  absoluteExpiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  userAgent: string | null;
  ip: string | null;
}

export interface ProductDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  subcategory: string | null;
  tags: string[];
  images: ProductImage[];
  specifications: { label: string; value: string }[];
  sizeChart: { size: string; measurements: string }[] | null;
  shippingInfo: string | null;
  isActive: boolean;
  isBestseller: boolean;
  ratingAvg: number;
  ratingCount: number;
  /** Units sold — drives the "popular" sort. */
  popularity: number;
  // ---- Denormalised from variants (see syncProductAggregates) ----
  minPrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  colors: string[];
  sizes: string[];
  skus: string[];
  inStock: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface VariantDoc {
  _id: ObjectId;
  productId: ObjectId;
  sku: string;
  color: string | null;
  size: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  images: ProductImage[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartItemDoc {
  variantId: ObjectId;
  quantity: number;
  addedAt: Date;
}

export interface CartDoc {
  _id: ObjectId;
  /** SHA-256 of the guest cart cookie value (guest carts only). */
  guestKeyHash: string | null;
  userId: ObjectId | null;
  items: CartItemDoc[];
  promoCode: string | null;
  status: "active" | "checked_out" | "merged";
  createdAt: Date;
  updatedAt: Date;
  /** Guest carts expire via TTL index; user carts have null. */
  expiresAt: Date | null;
}

export interface PromotionDoc {
  _id: ObjectId;
  /** Normalised (upper-case) code. */
  code: string;
  description: string;
  type: "percentage" | "fixed";
  value: number;
  maxDiscount: number | null;
  minSubtotal: number | null;
  eligibleProductIds: ObjectId[];
  eligibleCategories: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  redemptionCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PromotionRedemptionDoc {
  _id: ObjectId;
  promotionId: ObjectId;
  userId: ObjectId;
  orderId: ObjectId;
  discount: number;
  createdAt: Date;
}

export interface OrderItemDoc {
  productId: ObjectId;
  variantId: ObjectId;
  slug: string;
  name: string;
  image: ProductImage | null;
  sku: string;
  color: string | null;
  size: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
}

export interface OrderDoc {
  _id: ObjectId;
  orderNumber: string;
  userId: ObjectId;
  idempotencyKey: string;
  items: OrderItemDoc[];
  shippingAddress: ShippingAddress;
  contact: { name: string; email: string; phone: string };
  deliveryMethod: DeliveryMethod;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  currency: string;
  promo: { code: string; promotionId: ObjectId; discount: number } | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date; by: ObjectId | null; note?: string }[];
  note: string | null;
  /** When an invoice was last emailed to the customer (absent = never). */
  invoiceSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookEventDoc {
  _id: string; // provider event id — unique, gives idempotent webhook processing
  provider: string;
  receivedAt: Date;
  payload: unknown;
}

export type AttributeType = "brand" | "category" | "subcategory" | "color" | "size";

/**
 * Admin-managed catalog vocabulary. Products and variants store the attribute
 * *name* (denormalised, so catalog filters stay simple index lookups); renames
 * cascade to every product/variant that uses the old name.
 */
export interface AttributeDoc {
  _id: ObjectId;
  type: AttributeType;
  name: string;
  /** Lower-cased name used for uniqueness and case-insensitive matching. */
  nameKey: string;
  /** Subcategories belong to a category; null for every other type. */
  parentId: ObjectId | null;
  /** Swatch colour for `color` attributes (#rrggbb). */
  hex: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Append-only money ledger. Every payment collected or refunded writes one
 * row, in the same DB transaction as the order change, so finance reports
 * reconcile exactly with orders. Amounts are signed minor units:
 * payment > 0, refund < 0. Rows are never edited — corrections are new rows.
 */
export interface TransactionDoc {
  _id: ObjectId;
  type: "payment" | "refund";
  amount: number;
  currency: string;
  orderId: ObjectId;
  orderNumber: string;
  method: PaymentMethod | "gateway";
  /** Gateway reference, or a note like "COD collected by courier". */
  reference: string | null;
  note: string | null;
  /** Staff user who recorded it; null when it came from a payment webhook. */
  createdBy: ObjectId | null;
  createdAt: Date;
}

/**
 * Product review. Only customers with a delivered order containing the product
 * can write one (one per customer per product). Staff with reviews:moderate can
 * reply (one public reply) and hide reviews. Hidden reviews don't count toward
 * the product's rating.
 */
export interface ReviewDoc {
  _id: ObjectId;
  productId: ObjectId;
  userId: ObjectId;
  /** The delivered order that made the customer eligible (proof of purchase). */
  orderId: ObjectId;
  rating: 1 | 2 | 3 | 4 | 5;
  title: string | null;
  body: string;
  status: "published" | "hidden";
  /** Snapshots so the public list doesn't need a users join. */
  authorName: string;
  authorPhoto: string | null;
  /** Variant the customer bought, e.g. "Black · M" (from the order snapshot). */
  variantLabel: string | null;
  reply: {
    body: string;
    authorId: ObjectId;
    authorName: string;
    authorRole: "moderator" | "admin";
    createdAt: Date;
    updatedAt: Date;
  } | null;
  moderatedBy: ObjectId | null;
  moderatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * One storefront page view (first-party, privacy-friendly analytics).
 * No raw IP is stored: `visitorId` is a salted hash that changes every day, so
 * it counts unique visitors per day without tracking anyone across days.
 * Coordinates are rounded (~11 km). Expires after ~13 months (TTL index).
 */
export interface PageviewDoc {
  _id: ObjectId;
  ts: Date;
  path: string;
  /** External referrer host only (e.g. "facebook.com"); null for direct/internal. */
  referrer: string | null;
  utmSource: string | null;
  country: string | null; // ISO 3166-1 alpha-2
  region: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  device: "mobile" | "tablet" | "desktop";
  browser: string;
  os: string;
  visitorId: string;
  /** True for synthetic demo rows from scripts/seed-analytics.mts. */
  demo?: boolean;
}

/** Store design settings, one document per kind (admin-only, see design:manage). */
interface SiteSettingBase {
  updatedAt: Date;
  updatedBy: ObjectId | null;
}
export interface ThemeSettingDoc extends SiteSettingBase {
  _id: "theme";
  themeId: string;
}
export interface HomeSettingDoc extends SiteSettingBase {
  _id: "home";
  /** Stored as entered; re-validated (and gaps filled from defaults) on read. */
  sections: unknown[];
}
export interface StoreSettingDoc extends SiteSettingBase {
  _id: "store";
  /** Store profile as entered; re-validated on read. */
  profile: unknown;
}
export type SiteSettingDoc = ThemeSettingDoc | HomeSettingDoc | StoreSettingDoc;
