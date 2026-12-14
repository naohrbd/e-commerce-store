import "server-only";
import { MongoServerError, ObjectId, type Filter, type Sort } from "mongodb";
import { revalidateTag } from "next/cache";
import { collections } from "@/lib/server/mongodb";
import { conflict, forbidden, notFound } from "@/lib/server/http";
import { decodeCursor, encodeCursor } from "@/lib/server/cursor";
import { CATALOG_TAG, productTag } from "@/lib/server/repos/catalog";
import type { ProductDoc, ReviewDoc, UserDoc } from "@/lib/server/db-types";
import type {
  AdminReview,
  AdminReviewList,
  Review,
  ReviewEligibility,
  ReviewPage,
  ReviewSummary,
} from "@/types";
import type { adminReviewQuerySchema, reviewInputSchema, reviewListQuerySchema } from "@/lib/validation";
import type { z } from "zod";

type ReviewInput = z.output<typeof reviewInputSchema>;

/** Public display name: "Shahariar Esha" → "Shahariar E." (no full surnames on public pages). */
function displayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  if (parts.length === 1) return parts[0]!.slice(0, 40);
  return `${parts[0]!.slice(0, 40)} ${parts.at(-1)![0]!.toUpperCase()}.`;
}

export function toReview(doc: ReviewDoc): Review {
  return {
    id: doc._id.toHexString(),
    rating: doc.rating,
    title: doc.title,
    body: doc.body,
    authorName: doc.authorName,
    authorPhoto: doc.authorPhoto,
    variantLabel: doc.variantLabel,
    verifiedPurchase: true,
    reply: doc.reply
      ? {
          body: doc.reply.body,
          authorName: doc.reply.authorName,
          authorRole: doc.reply.authorRole,
          createdAt: doc.reply.createdAt.toISOString(),
          updatedAt: doc.reply.updatedAt.toISOString(),
        }
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    edited: doc.updatedAt.getTime() - doc.createdAt.getTime() > 60_000,
  };
}

async function activeProductBySlug(slug: string): Promise<ProductDoc> {
  const { products } = await collections();
  const product = await products.findOne({ slug, isActive: true });
  if (!product) throw notFound("Product not found");
  return product;
}

// ---------------------------------------------------------------- summary & rating

export async function reviewSummary(productId: ObjectId): Promise<ReviewSummary> {
  const { reviews } = await collections();
  const rows = await reviews
    .aggregate<{ _id: number; n: number }>([
      { $match: { productId, status: "published" } },
      { $group: { _id: "$rating", n: { $sum: 1 } } },
    ])
    .toArray();
  const distribution: ReviewSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const r of rows) distribution[r._id - 1] = r.n;
  const count = distribution.reduce((a, b) => a + b, 0);
  const sum = distribution.reduce((acc, n, i) => acc + n * (i + 1), 0);
  return { average: count ? Math.round((sum / count) * 10) / 10 : 0, count, distribution };
}

/**
 * Keeps the product's denormalised rating (used by cards, sorting and
 * filters) in step with its published reviews, then refreshes cached pages.
 */
async function syncProductRating(productId: ObjectId) {
  const { products } = await collections();
  const summary = await reviewSummary(productId);
  const product = await products.findOneAndUpdate(
    { _id: productId },
    { $set: { ratingAvg: summary.average, ratingCount: summary.count, updatedAt: new Date() } },
    { projection: { slug: 1 } },
  );
  if (product) revalidateTag(productTag(product.slug), "max");
  revalidateTag(CATALOG_TAG, "max");
}

// ---------------------------------------------------------------- public list

export async function listProductReviews(
  slug: string,
  q: z.output<typeof reviewListQuerySchema>,
): Promise<ReviewPage> {
  const product = await activeProductBySlug(slug);
  const { reviews } = await collections();

  const filter: Filter<ReviewDoc> = { productId: product._id, status: "published" };
  if (q.rating) filter.rating = q.rating as ReviewDoc["rating"];

  // Keyset pagination with _id as tie-breaker (stable, no duplicates).
  const cursor = decodeCursor(q.cursor);
  let sort: Sort;
  if (q.sort === "newest") {
    sort = { _id: -1 };
    if (cursor) filter._id = { $lt: new ObjectId(cursor.id) };
  } else {
    const dir = q.sort === "highest" ? -1 : 1;
    sort = { rating: dir, _id: -1 };
    if (cursor) {
      const v = cursor.v as ReviewDoc["rating"];
      filter.$or = [
        { rating: dir === -1 ? { $lt: v } : { $gt: v } },
        { rating: v, _id: { $lt: new ObjectId(cursor.id) } },
      ];
    }
  }

  const [docs, summary] = await Promise.all([
    reviews.find(filter).sort(sort).limit(q.limit + 1).toArray(),
    reviewSummary(product._id),
  ]);
  const page = docs.slice(0, q.limit);
  const last = page.at(-1);
  return {
    items: page.map(toReview),
    nextCursor: docs.length > q.limit && last ? encodeCursor({ v: last.rating, id: last._id.toHexString() }) : null,
    summary,
  };
}

// ---------------------------------------------------------------- customer actions

async function deliveredOrderWith(userId: ObjectId, productId: ObjectId) {
  const { orders } = await collections();
  return orders.findOne(
    { userId, status: "delivered", "items.productId": productId },
    { sort: { createdAt: -1 }, projection: { _id: 1, items: 1 } },
  );
}

export async function getEligibility(user: UserDoc | null, slug: string): Promise<ReviewEligibility> {
  if (!user) return { eligible: false, reason: "not_signed_in", review: null };
  const product = await activeProductBySlug(slug);
  const { reviews, orders } = await collections();
  const existing = await reviews.findOne({ productId: product._id, userId: user._id });
  if (existing) return { eligible: true, review: toReview(existing) };
  if (await deliveredOrderWith(user._id, product._id)) return { eligible: true, review: null };
  const anyOrder = await orders.findOne(
    { userId: user._id, status: { $ne: "cancelled" }, "items.productId": product._id },
    { projection: { _id: 1 } },
  );
  return { eligible: false, reason: anyOrder ? "not_delivered" : "not_purchased", review: null };
}

/**
 * Create or update the caller's review. Creating requires a delivered order
 * containing the product (proof of purchase). Editing keeps any staff reply.
 */
export async function upsertOwnReview(user: UserDoc, slug: string, input: ReviewInput): Promise<Review> {
  const product = await activeProductBySlug(slug);
  const { reviews } = await collections();
  const now = new Date();

  const existing = await reviews.findOne({ productId: product._id, userId: user._id });
  if (existing) {
    const updated = await reviews.findOneAndUpdate(
      { _id: existing._id, userId: user._id },
      {
        $set: {
          rating: input.rating as ReviewDoc["rating"],
          title: input.title,
          body: input.body,
          authorName: displayName(user.name),
          authorPhoto: user.photoURL,
          updatedAt: now,
        },
      },
      { returnDocument: "after" },
    );
    await syncProductRating(product._id);
    return toReview(updated!);
  }

  const order = await deliveredOrderWith(user._id, product._id);
  if (!order) {
    throw forbidden("You can review this product once an order containing it has been delivered.");
  }
  const item = order.items.find((i) => i.productId.equals(product._id));
  const doc: ReviewDoc = {
    _id: new ObjectId(),
    productId: product._id,
    userId: user._id,
    orderId: order._id,
    rating: input.rating as ReviewDoc["rating"],
    title: input.title,
    body: input.body,
    status: "published",
    authorName: displayName(user.name),
    authorPhoto: user.photoURL,
    variantLabel: item ? [item.color, item.size].filter(Boolean).join(" · ") || null : null,
    reply: null,
    moderatedBy: null,
    moderatedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await reviews.insertOne(doc);
  } catch (err) {
    // Two tabs submitting at once: the unique (productId, userId) index wins.
    if (err instanceof MongoServerError && err.code === 11000) {
      throw conflict("already_reviewed", "You've already reviewed this product — edit your review instead.");
    }
    throw err;
  }
  await syncProductRating(product._id);
  return toReview(doc);
}

export async function deleteOwnReview(user: UserDoc, slug: string) {
  const product = await activeProductBySlug(slug);
  const { reviews } = await collections();
  const res = await reviews.deleteOne({ productId: product._id, userId: user._id });
  if (res.deletedCount === 0) throw notFound("You haven't reviewed this product");
  await syncProductRating(product._id);
}

// ---------------------------------------------------------------- staff (reviews:moderate)

export async function listAdminReviews(q: z.output<typeof adminReviewQuerySchema>): Promise<AdminReviewList> {
  const { reviews, products } = await collections();
  const base: Filter<ReviewDoc> = {};
  if (q.rating) base.rating = q.rating as ReviewDoc["rating"];
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const productIds = (await products.find({ name: rx }, { projection: { _id: 1 } }).limit(200).toArray()).map(
      (p) => p._id,
    );
    base.$or = [{ body: rx }, { title: rx }, { authorName: rx }, { productId: { $in: productIds } }];
  }
  const filter: Filter<ReviewDoc> = { ...base };
  if (q.status) filter.status = q.status;
  if (q.replied) filter.reply = q.replied === "yes" ? { $ne: null } : null;
  if (q.cursor) filter._id = { $lt: new ObjectId(q.cursor) };

  const [rows, [counts]] = await Promise.all([
    adminReviewRows(filter, q.limit + 1),
    reviews
      .aggregate<{ all: number; published: number; hidden: number; unreplied: number }>([
        { $match: base },
        {
          $group: {
            _id: null,
            all: { $sum: 1 },
            published: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } },
            hidden: { $sum: { $cond: [{ $eq: ["$status", "hidden"] }, 1, 0] } },
            unreplied: { $sum: { $cond: [{ $eq: ["$reply", null] }, 1, 0] } },
          },
        },
      ])
      .toArray(),
  ]);

  const page = rows.slice(0, q.limit);
  return {
    items: page,
    nextCursor: rows.length > q.limit ? page.at(-1)!.id : null,
    counts: counts ?? { all: 0, published: 0, hidden: 0, unreplied: 0 },
  };
}

/** Reviews joined with product, customer email and order number (staff view only). */
async function adminReviewRows(filter: Filter<ReviewDoc>, limit: number): Promise<AdminReview[]> {
  const { reviews } = await collections();
  const rows = await reviews
    .aggregate<ReviewDoc & { p?: ProductDoc; u?: { email: string }; o?: { orderNumber: string } }>([
      { $match: filter },
      { $sort: { _id: -1 } },
      { $limit: limit },
      { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "p" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "u", pipeline: [{ $project: { email: 1 } }] } },
      { $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "o", pipeline: [{ $project: { orderNumber: 1 } }] } },
      { $set: { p: { $first: "$p" }, u: { $first: "$u" }, o: { $first: "$o" } } },
    ])
    .toArray();
  return rows.map((r) => ({
    ...toReview(r),
    status: r.status,
    product: {
      id: r.productId.toHexString(),
      name: r.p?.name ?? "Deleted product",
      slug: r.p?.slug ?? "",
      image: r.p?.images?.[0] ?? null,
    },
    customer: { id: r.userId.toHexString(), email: r.u?.email ?? null },
    orderNumber: r.o?.orderNumber ?? null,
    moderatedAt: r.moderatedAt?.toISOString() ?? null,
  }));
}

async function reviewOr404(id: ObjectId) {
  const { reviews } = await collections();
  const review = await reviews.findOne({ _id: id });
  if (!review) throw notFound("Review not found");
  return review;
}

async function revalidateReviewProduct(productId: ObjectId) {
  const { products } = await collections();
  const p = await products.findOne({ _id: productId }, { projection: { slug: 1 } });
  if (p) revalidateTag(productTag(p.slug), "max");
}

/** Create or edit the single public staff reply on a review. */
export async function setReply(staff: UserDoc, id: ObjectId, body: string) {
  const review = await reviewOr404(id);
  const { reviews } = await collections();
  const now = new Date();
  await reviews.updateOne(
    { _id: id },
    {
      $set: {
        reply: {
          body,
          authorId: staff._id,
          authorName: displayName(staff.name),
          authorRole: staff.role === "admin" ? "admin" : "moderator",
          createdAt: review.reply?.createdAt ?? now,
          updatedAt: now,
        },
      },
    },
  );
  await revalidateReviewProduct(review.productId);
}

export async function deleteReply(id: ObjectId) {
  const review = await reviewOr404(id);
  const { reviews } = await collections();
  await reviews.updateOne({ _id: id }, { $set: { reply: null } });
  await revalidateReviewProduct(review.productId);
}

/** Hide/unhide. Hidden reviews vanish from the product page and its rating. */
export async function setReviewStatus(staff: UserDoc, id: ObjectId, status: ReviewDoc["status"]) {
  const review = await reviewOr404(id);
  const { reviews } = await collections();
  await reviews.updateOne(
    { _id: id },
    { $set: { status, moderatedBy: staff._id, moderatedAt: new Date() } },
  );
  await syncProductRating(review.productId);
}

export async function getAdminReview(id: ObjectId): Promise<AdminReview> {
  const [row] = await adminReviewRows({ _id: id }, 1);
  if (!row) throw notFound("Review not found");
  return row;
}
