import "server-only";
import type { ObjectId } from "mongodb";
import { collections } from "@/lib/server/mongodb";
import { DELIVERY_METHODS, FREE_SHIPPING_THRESHOLD, type DeliveryMethod } from "@/lib/shop-config";
import { formatMoney } from "@/lib/format";
import type { CartDoc, ProductDoc, PromotionDoc, VariantDoc } from "@/lib/server/db-types";
import type { Cart, CartLine, CartLineIssue, PromoResult } from "@/types";

/**
 * The ONLY place totals are computed. The client renders what this returns
 * and never sends prices or discounts back — checkout recomputes from scratch.
 */

export interface PricedLine extends CartLine {
  category: string;
  variantDoc: VariantDoc | null;
  productDoc: ProductDoc | null;
}

export interface PricedCart {
  dto: Cart;
  lines: PricedLine[];
  promotion: PromotionDoc | null;
}

function toCartLine(line: PricedLine): CartLine {
  return {
    variantId: line.variantId,
    productId: line.productId,
    slug: line.slug,
    name: line.name,
    image: line.image,
    sku: line.sku,
    color: line.color,
    size: line.size,
    unitPrice: line.unitPrice,
    compareAtPrice: line.compareAtPrice,
    quantity: line.quantity,
    lineTotal: line.lineTotal,
    stock: line.stock,
    issues: line.issues,
  };
}

export async function priceCart(
  cart: CartDoc,
  opts: { deliveryMethod: DeliveryMethod; userId: ObjectId | null },
): Promise<PricedCart> {
  const { variants, products, promotions } = await collections();

  const variantIds = cart.items.map((i) => i.variantId);
  const variantDocs = variantIds.length
    ? await variants.find({ _id: { $in: variantIds } }).toArray()
    : [];
  const variantMap = new Map(variantDocs.map((v) => [v._id.toHexString(), v]));
  const productIds = [...new Set(variantDocs.map((v) => v.productId.toHexString()))];
  const productDocs = productIds.length
    ? await products.find({ _id: { $in: variantDocs.map((v) => v.productId) } }).toArray()
    : [];
  const productMap = new Map(productDocs.map((p) => [p._id.toHexString(), p]));

  const lines: PricedLine[] = cart.items.map((item) => {
    const variant = variantMap.get(item.variantId.toHexString()) ?? null;
    const product = variant ? (productMap.get(variant.productId.toHexString()) ?? null) : null;
    const issues: CartLineIssue[] = [];
    const available = Boolean(variant?.isActive && product?.isActive);

    if (!available) issues.push("unavailable");
    else if (variant!.stock <= 0) issues.push("out_of_stock");
    else if (variant!.stock < item.quantity) issues.push("insufficient_stock");

    const unitPrice = variant?.price ?? 0;
    return {
      variantId: item.variantId.toHexString(),
      productId: product?._id.toHexString() ?? "",
      slug: product?.slug ?? "",
      name: product?.name ?? "Unavailable product",
      image: variant?.images[0] ?? product?.images[0] ?? null,
      sku: variant?.sku ?? "",
      color: variant?.color ?? null,
      size: variant?.size ?? null,
      unitPrice,
      compareAtPrice: variant?.compareAtPrice ?? null,
      quantity: item.quantity,
      lineTotal: available ? unitPrice * item.quantity : 0,
      stock: variant?.stock ?? 0,
      issues,
      category: product?.category ?? "",
      variantDoc: variant,
      productDoc: product,
    };
  });

  const billable = lines.filter((l) => l.issues.length === 0);
  const subtotal = billable.reduce((sum, l) => sum + l.lineTotal, 0);

  let promo: PromoResult | null = null;
  let promotion: PromotionDoc | null = null;
  if (cart.promoCode) {
    promotion = await promotions.findOne({ code: cart.promoCode });
    promo = await evaluatePromotion(promotion, cart.promoCode, billable, subtotal, opts.userId);
    if (!promo.valid) promotion = null;
  }

  const discount = promo?.valid ? promo.discount : 0;
  const method = DELIVERY_METHODS[opts.deliveryMethod];
  const afterDiscount = subtotal - discount;
  const deliveryFee =
    billable.length === 0
      ? 0
      : opts.deliveryMethod === "standard" && afterDiscount >= FREE_SHIPPING_THRESHOLD
        ? 0
        : method.fee;

  const dto: Cart = {
    id: cart._id.toHexString(),
    lines: lines.map(toCartLine),
    promo,
    totals: {
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal,
      discount,
      deliveryFee,
      total: afterDiscount + deliveryFee,
      deliveryMethod: opts.deliveryMethod,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    },
    hasIssues: lines.some((l) => l.issues.length > 0),
  };

  return { dto, lines, promotion };
}

export async function evaluatePromotion(
  promotion: PromotionDoc | null,
  code: string,
  lines: PricedLine[],
  subtotal: number,
  userId: ObjectId | null,
): Promise<PromoResult> {
  const fail = (message: string): PromoResult => ({ code, valid: false, message, discount: 0 });
  const now = new Date();

  if (!promotion || !promotion.isActive) return fail("This promo code is not valid.");
  if (promotion.startsAt && promotion.startsAt > now) return fail("This promo code isn't active yet.");
  if (promotion.endsAt && promotion.endsAt <= now) return fail("This promo code has expired.");
  if (promotion.usageLimit !== null && promotion.redemptionCount >= promotion.usageLimit) {
    return fail("This promo code has been fully redeemed.");
  }
  if (promotion.perCustomerLimit !== null && userId) {
    const { redemptions } = await collections();
    const used = await redemptions.countDocuments({ promotionId: promotion._id, userId });
    if (used >= promotion.perCustomerLimit) return fail("You've already used this promo code.");
  }
  if (promotion.minSubtotal !== null && subtotal < promotion.minSubtotal) {
    return fail(`Add ${formatMoney(promotion.minSubtotal - subtotal)} more to use this code.`);
  }

  const restricted = promotion.eligibleProductIds.length > 0 || promotion.eligibleCategories.length > 0;
  const eligibleIds = new Set(promotion.eligibleProductIds.map((id) => id.toHexString()));
  const eligibleSubtotal = restricted
    ? lines
        .filter((l) => eligibleIds.has(l.productId) || promotion.eligibleCategories.includes(l.category))
        .reduce((sum, l) => sum + l.lineTotal, 0)
    : subtotal;

  if (eligibleSubtotal <= 0) return fail("This code doesn't apply to the items in your cart.");

  let discount =
    promotion.type === "percentage"
      ? Math.floor((eligibleSubtotal * promotion.value) / 100)
      : promotion.value;
  if (promotion.maxDiscount !== null) discount = Math.min(discount, promotion.maxDiscount);
  discount = Math.min(discount, eligibleSubtotal);

  return {
    code,
    valid: true,
    message:
      promotion.description ||
      (promotion.type === "percentage" ? `${promotion.value}% off applied` : "Discount applied"),
    discount,
  };
}
