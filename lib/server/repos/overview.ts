import "server-only";
import { collections } from "@/lib/server/mongodb";
import { toOrderSummary } from "@/lib/server/serialize";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop-config";
import type { AdminOverview } from "@/types";

const LOW_STOCK = 3;

/** Operational snapshot for every staff role — no revenue figures here (those need finance:read). */
export async function adminOverview(): Promise<AdminOverview> {
  const { orders, variants, products } = await collections();
  const [statusRows, low, outOfStock, active, recent] = await Promise.all([
    orders.aggregate<{ _id: OrderStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
    variants
      .aggregate<{ productId: import("mongodb").ObjectId; name: string; slug: string; sku: string; color: string | null; size: string | null; stock: number }>([
        { $match: { isActive: true, stock: { $lte: LOW_STOCK } } },
        { $sort: { stock: 1, _id: 1 } },
        { $limit: 12 },
        { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "p" } },
        { $unwind: "$p" },
        { $match: { "p.isActive": true } },
        { $project: { productId: 1, sku: 1, color: 1, size: 1, stock: 1, name: "$p.name", slug: "$p.slug" } },
      ])
      .toArray(),
    products.countDocuments({ isActive: true, inStock: false }),
    products.countDocuments({ isActive: true }),
    orders.find().sort({ _id: -1 }).limit(8).toArray(),
  ]);
  const ordersByStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  for (const r of statusRows) ordersByStatus[r._id] = r.n;
  return {
    ordersByStatus,
    toFulfil: ordersByStatus.pending + ordersByStatus.confirmed + ordersByStatus.processing,
    lowStock: low.map((v) => ({ ...v, productId: v.productId.toHexString() })),
    outOfStockProducts: outOfStock,
    activeProducts: active,
    recentOrders: recent.map(toOrderSummary),
  };
}
