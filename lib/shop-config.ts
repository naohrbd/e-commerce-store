/**
 * Business rules shared by the client (for display) and the server (for enforcement).
 * The server is always the source of truth — the client only uses these to render hints.
 * All money values are integer minor units (poisha) to avoid floating-point drift.
 */
export const CURRENCY = "BDT";
export const LOCALE = "en-BD";

export const MAX_QTY_PER_LINE = 10;
export const MAX_CART_LINES = 50;

export const DELIVERY_METHODS = {
  standard: { label: "Standard delivery", eta: "3–5 business days", fee: 8_000 },
  express: { label: "Express delivery", eta: "1–2 business days", fee: 15_000 },
} as const;
export type DeliveryMethod = keyof typeof DELIVERY_METHODS;

/** Standard delivery is free at or above this subtotal (after discount). */
export const FREE_SHIPPING_THRESHOLD = 300_000;

/**
 * Promotion stacking policy: exactly ONE promo code per order. Promo discounts
 * apply on top of variant sale prices (the sale price is the price you pay).
 */
export const PROMO_STACKING = "single-code" as const;

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PRODUCT_SORTS = ["newest", "price_asc", "price_desc", "popular", "rating"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const PAGE_SIZE = 12;
