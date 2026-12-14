import "server-only";
import type {
  AdminOrder,
  Order,
  OrderSummary,
  ProductBadge,
  ProductCard,
  ProductDetail,
  Promotion,
  SessionUser,
  UserProfile,
} from "@/types";
import type { OrderDoc, ProductDoc, PromotionDoc, UserDoc, VariantDoc } from "@/lib/server/db-types";

/**
 * Explicit DTO mappers: only whitelisted fields ever leave the server.
 * (Never `return doc` from a route — it leaks internal fields like hashes.)
 */

export function toSessionUser(user: UserDoc): SessionUser {
  return {
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    photoURL: user.photoURL,
    role: user.role,
  };
}

export function toUserProfile(user: UserDoc): UserProfile {
  return {
    ...toSessionUser(user),
    phone: user.phone,
    addresses: user.addresses,
    createdAt: user.createdAt.toISOString(),
  };
}

const NEW_PRODUCT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function badges(p: ProductDoc): ProductBadge[] {
  const list: ProductBadge[] = [];
  if (!p.inStock) list.push("out_of_stock");
  if (p.discountPercent > 0) list.push("sale");
  if (p.isBestseller) list.push("bestseller");
  if (Date.now() - p.createdAt.getTime() < NEW_PRODUCT_WINDOW_MS) list.push("new");
  return list;
}

export function toProductCard(p: ProductDoc): ProductCard {
  return {
    id: p._id.toHexString(),
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    image: p.images[0] ?? null,
    minPrice: p.minPrice,
    compareAtPrice: p.compareAtPrice,
    discountPercent: p.discountPercent,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    inStock: p.inStock,
    badges: badges(p),
    colors: p.colors,
    sizes: p.sizes,
  };
}

export function toProductDetail(
  p: ProductDoc,
  variants: VariantDoc[],
  colorSwatches: Record<string, string> = {},
): ProductDetail {
  return {
    ...toProductCard(p),
    description: p.description,
    subcategory: p.subcategory,
    tags: p.tags,
    images: p.images,
    specifications: p.specifications,
    sizeChart: p.sizeChart,
    shippingInfo: p.shippingInfo,
    isActive: p.isActive,
    isBestseller: p.isBestseller,
    colorSwatches: Object.fromEntries(
      [...new Set(variants.map((v) => v.color).filter((c): c is string => Boolean(c)))]
        .filter((c) => colorSwatches[c])
        .map((c) => [c, colorSwatches[c]!]),
    ),
    createdAt: p.createdAt.toISOString(),
    variants: variants.map((v) => ({
      id: v._id.toHexString(),
      sku: v.sku,
      color: v.color,
      size: v.size,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      stock: v.stock,
      images: v.images,
      isActive: v.isActive,
    })),
  };
}

export function toOrder(o: OrderDoc): Order {
  return {
    id: o._id.toHexString(),
    orderNumber: o.orderNumber,
    items: o.items.map((i) => ({
      ...i,
      productId: i.productId.toHexString(),
      variantId: i.variantId.toHexString(),
    })),
    shippingAddress: o.shippingAddress,
    contact: o.contact,
    deliveryMethod: o.deliveryMethod,
    subtotal: o.subtotal,
    discount: o.discount,
    deliveryFee: o.deliveryFee,
    total: o.total,
    currency: o.currency,
    promo: o.promo ? { code: o.promo.code, discount: o.promo.discount } : null,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentRef: o.paymentRef,
    status: o.status,
    statusHistory: o.statusHistory.map((h) => ({
      status: h.status,
      at: h.at.toISOString(),
      note: h.note,
    })),
    note: o.note,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export function toAdminOrder(o: OrderDoc): AdminOrder {
  return { ...toOrder(o), userId: o.userId.toHexString(), invoiceSentAt: o.invoiceSentAt?.toISOString() ?? null };
}

export function toOrderSummary(o: OrderDoc): OrderSummary {
  return {
    id: o._id.toHexString(),
    orderNumber: o.orderNumber,
    total: o.total,
    itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
    status: o.status,
    paymentStatus: o.paymentStatus,
    createdAt: o.createdAt.toISOString(),
  };
}

export function toPromotion(p: PromotionDoc): Promotion {
  return {
    id: p._id.toHexString(),
    code: p.code,
    description: p.description,
    type: p.type,
    value: p.value,
    maxDiscount: p.maxDiscount,
    minSubtotal: p.minSubtotal,
    eligibleProductIds: p.eligibleProductIds.map((id) => id.toHexString()),
    eligibleCategories: p.eligibleCategories,
    startsAt: p.startsAt?.toISOString() ?? null,
    endsAt: p.endsAt?.toISOString() ?? null,
    isActive: p.isActive,
    usageLimit: p.usageLimit,
    perCustomerLimit: p.perCustomerLimit,
    redemptionCount: p.redemptionCount,
    createdAt: p.createdAt.toISOString(),
  };
}
