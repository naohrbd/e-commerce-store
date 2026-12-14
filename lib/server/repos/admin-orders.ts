import "server-only";
import type { Filter } from "mongodb";
import { collections } from "@/lib/server/mongodb";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/shop-config";
import type { OrderDoc } from "@/lib/server/db-types";
import type { AdminOrderSummary } from "@/types";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Shared by the order list and its summary, so tab counts always match the list. */
export function adminOrderFilter({
  status,
  q,
  from,
  to,
}: {
  status?: OrderStatus;
  q?: string;
  from?: string;
  to?: string;
}): Filter<OrderDoc> {
  const filter: Filter<OrderDoc> = {};
  if (status) filter.status = status;
  if (from || to) {
    filter.createdAt = {
      ...(from && { $gte: new Date(`${from}T00:00:00.000Z`) }),
      ...(to && { $lte: new Date(`${to}T23:59:59.999Z`) }),
    };
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ orderNumber: rx }, { "contact.email": rx }, { "contact.phone": rx }, { "contact.name": rx }];
  }
  return filter;
}

/**
 * Counts per status (for the tabs) and the work queues shown above the list,
 * for the same search/date filter as the list (status excluded).
 */
export async function getAdminOrderSummary(filter: Filter<OrderDoc>): Promise<AdminOrderSummary> {
  const { orders } = await collections();
  const [row] = await orders
    .aggregate<{
      byStatus: { _id: OrderStatus; count: number }[];
      toCollect: { amount: number; count: number }[];
    }>([
      { $match: filter },
      {
        $facet: {
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          // Cash still owed on orders that are on their way or delivered.
          toCollect: [
            { $match: { paymentStatus: "pending", status: { $in: ["shipped", "delivered"] } } },
            { $group: { _id: null, amount: { $sum: "$total" }, count: { $sum: 1 } } },
          ],
        },
      },
    ])
    .toArray();

  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  for (const r of row?.byStatus ?? []) counts[r._id] = r.count;
  const collect = row?.toCollect[0];
  return {
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    toCollect: { amount: collect?.amount ?? 0, orders: collect?.count ?? 0 },
  };
}
