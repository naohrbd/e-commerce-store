import "server-only";
import { MongoClient, type Db } from "mongodb";
import { getEnv } from "@/env";
import type {
  AttributeDoc,
  TransactionDoc,
  ReviewDoc,
  PageviewDoc,
  SiteSettingDoc,
  CartDoc,
  OrderDoc,
  ProductDoc,
  PromotionDoc,
  PromotionRedemptionDoc,
  SessionDoc,
  UserDoc,
  VariantDoc,
  WebhookEventDoc,
} from "@/lib/server/db-types";

/**
 * One MongoClient per server process. In development the module is re-evaluated
 * on every HMR update, so the promise is parked on globalThis to avoid leaking
 * connection pools.
 */
const globalForMongo = globalThis as unknown as {
  _mongoClient?: Promise<MongoClient>;
  _mongoIndexes?: Promise<void>;
};

function getClient(): Promise<MongoClient> {
  if (!globalForMongo._mongoClient) {
    const client = new MongoClient(getEnv().MONGODB_URI, {
      appName: "storefront",
      maxPoolSize: 10,
    });
    globalForMongo._mongoClient = client.connect().catch((err) => {
      globalForMongo._mongoClient = undefined; // allow retry on next request
      throw err;
    });
  }
  return globalForMongo._mongoClient;
}

export async function mongoClient(): Promise<MongoClient> {
  return getClient();
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  const db = client.db(getEnv().MONGODB_DB);
  globalForMongo._mongoIndexes ??= ensureIndexes(db).catch((err) => {
    globalForMongo._mongoIndexes = undefined;
    console.error("[mongodb] failed to ensure indexes", err);
  });
  await globalForMongo._mongoIndexes;
  return db;
}

export async function collections() {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    products: db.collection<ProductDoc>("products"),
    variants: db.collection<VariantDoc>("productVariants"),
    carts: db.collection<CartDoc>("carts"),
    promotions: db.collection<PromotionDoc>("promotions"),
    redemptions: db.collection<PromotionRedemptionDoc>("promotionRedemptions"),
    orders: db.collection<OrderDoc>("orders"),
    webhookEvents: db.collection<WebhookEventDoc>("webhookEvents"),
    attributes: db.collection<AttributeDoc>("attributes"),
    transactions: db.collection<TransactionDoc>("transactions"),
    reviews: db.collection<ReviewDoc>("reviews"),
    pageviews: db.collection<PageviewDoc>("pageviews"),
    siteSettings: db.collection<SiteSettingDoc>("siteSettings"),
  };
}

export type Collections = Awaited<ReturnType<typeof collections>>;

/** Idempotent — createIndex is a no-op when an identical index exists. */
async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("users").createIndexes([
      { key: { firebaseUid: 1 }, unique: true },
      { key: { email: 1 } },
    ]),
    db.collection("sessions").createIndexes([
      { key: { userId: 1, revokedAt: 1 } },
      { key: { absoluteExpiresAt: 1 }, expireAfterSeconds: 0 },
    ]),
    db.collection("products").createIndexes([
      { key: { slug: 1 }, unique: true },
      { key: { isActive: 1, createdAt: -1, _id: -1 } },
      { key: { isActive: 1, minPrice: 1, _id: 1 } },
      { key: { isActive: 1, popularity: -1, _id: -1 } },
      { key: { isActive: 1, ratingAvg: -1, _id: -1 } },
      { key: { isActive: 1, category: 1, subcategory: 1 } },
      { key: { skus: 1 } },
    ]),
    db.collection("productVariants").createIndexes([
      { key: { sku: 1 }, unique: true },
      { key: { productId: 1 } },
      { key: { color: 1 } },
      { key: { size: 1 } },
    ]),
    db.collection("carts").createIndexes([
      {
        key: { guestKeyHash: 1 },
        unique: true,
        partialFilterExpression: { guestKeyHash: { $type: "string" } },
      },
      {
        key: { userId: 1 },
        unique: true,
        partialFilterExpression: { status: "active", userId: { $type: "objectId" } },
      },
      { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
    ]),
    db.collection("promotions").createIndexes([{ key: { code: 1 }, unique: true }]),
    db.collection("attributes").createIndexes([
      { key: { type: 1, parentId: 1, nameKey: 1 }, unique: true },
      { key: { type: 1, sortOrder: 1, nameKey: 1 } },
    ]),
    db.collection("transactions").createIndexes([
      { key: { createdAt: -1, _id: -1 } },
      { key: { type: 1, createdAt: -1 } },
      { key: { orderId: 1 } },
    ]),
    db.collection("users").createIndexes([{ key: { role: 1, _id: -1 } }]),
    db.collection("pageviews").createIndexes([
      // TTL index doubles as the time-range index (works for both sort directions).
      { key: { ts: 1 }, name: "pageviews_ttl", expireAfterSeconds: 400 * 24 * 3600 },
      { key: { country: 1, ts: -1 } },
    ]),
    db.collection("reviews").createIndexes([
      { key: { productId: 1, userId: 1 }, unique: true },
      { key: { productId: 1, status: 1, createdAt: -1, _id: -1 } },
      { key: { productId: 1, status: 1, rating: -1, _id: -1 } },
      { key: { status: 1, createdAt: -1, _id: -1 } },
      { key: { userId: 1, createdAt: -1 } },
    ]),
    db.collection("orders").createIndexes([{ key: { paymentStatus: 1, paymentMethod: 1 } }]),
    db.collection("promotionRedemptions").createIndexes([{ key: { promotionId: 1, userId: 1 } }]),
    db.collection("orders").createIndexes([
      { key: { userId: 1, createdAt: -1 } },
      { key: { userId: 1, idempotencyKey: 1 }, unique: true },
      { key: { orderNumber: 1 }, unique: true },
      { key: { status: 1, createdAt: -1 } },
      { key: { createdAt: -1, _id: -1 } },
    ]),
  ]);
}
