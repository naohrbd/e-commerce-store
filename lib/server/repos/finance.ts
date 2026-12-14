import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { collections } from "@/lib/server/mongodb";
import type { OrderDoc, TransactionDoc } from "@/lib/server/db-types";
import type { FinanceKpis, FinanceSummary, LedgerEntry, LedgerPage } from "@/types";
import type { ledgerQuerySchema } from "@/lib/validation";
import type { PaymentStatus } from "@/lib/shop-config";
import type { z } from "zod";

/** Reports use shop-local days (Bangladesh, UTC+6, no DST). */
export const SHOP_TZ = "Asia/Dhaka";
const DAY = 86_400_000;
export const dayStart = (d: string) => new Date(`${d}T00:00:00+06:00`);
const dayEndExclusive = (d: string) => new Date(dayStart(d).getTime() + DAY);
const ymd = (date: Date) => new Date(date.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);

async function kpis(from: Date, to: Date): Promise<FinanceKpis> {
  const { orders, transactions } = await collections();
  const [o] = await orders
    .aggregate<{ gross: number; n: number; discounts: number; delivery: number; cancelled: number }>([
      { $match: { createdAt: { $gte: from, $lt: to } } },
      {
        $group: {
          _id: null,
          gross: { $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, "$total", 0] } },
          n: { $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, 1, 0] } },
          discounts: { $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, "$discount", 0] } },
          delivery: { $sum: { $cond: [{ $ne: ["$status", "cancelled"] }, "$deliveryFee", 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
        },
      },
    ])
    .toArray();
  const [t] = await transactions
    .aggregate<{ collected: number; refunded: number }>([
      { $match: { createdAt: { $gte: from, $lt: to } } },
      {
        $group: {
          _id: null,
          collected: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
          refunded: { $sum: { $cond: [{ $eq: ["$type", "refund"] }, { $abs: "$amount" }, 0] } },
        },
      },
    ])
    .toArray();
  const gross = o?.gross ?? 0;
  const n = o?.n ?? 0;
  const collected = t?.collected ?? 0;
  const refunded = t?.refunded ?? 0;
  return {
    grossSales: gross,
    orders: n,
    averageOrderValue: n ? Math.round(gross / n) : 0,
    discounts: o?.discounts ?? 0,
    deliveryFees: o?.delivery ?? 0,
    collected,
    refunded,
    netCollected: collected - refunded,
    cancelledOrders: o?.cancelled ?? 0,
  };
}

export async function financeSummary(fromDay: string, toDay: string): Promise<FinanceSummary> {
  const { orders, transactions } = await collections();
  const from = dayStart(fromDay);
  const to = dayEndExclusive(toDay);
  const span = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - span);

  const inRange: Filter<OrderDoc> = { createdAt: { $gte: from, $lt: to }, status: { $ne: "cancelled" } };
  const dayExpr = (field: string) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: SHOP_TZ } });

  const [current, previous, outstandingRows, dailyOrders, dailyLedger, byPayment, byMethod, top, promos] =
    await Promise.all([
      kpis(from, to),
      kpis(prevFrom, from),
      orders
        .aggregate<{ _id: PaymentStatus; n: number; amount: number }>([
          { $match: { status: { $ne: "cancelled" }, paymentStatus: { $in: ["pending", "failed"] } } },
          { $group: { _id: "$paymentStatus", n: { $sum: 1 }, amount: { $sum: "$total" } } },
        ])
        .toArray(),
      orders
        .aggregate<{ _id: string; gross: number; n: number }>([
          { $match: inRange },
          { $group: { _id: dayExpr("$createdAt"), gross: { $sum: "$total" }, n: { $sum: 1 } } },
        ])
        .toArray(),
      transactions
        .aggregate<{ _id: string; collected: number; refunded: number }>([
          { $match: { createdAt: { $gte: from, $lt: to } } },
          {
            $group: {
              _id: dayExpr("$createdAt"),
              collected: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
              refunded: { $sum: { $cond: [{ $eq: ["$type", "refund"] }, { $abs: "$amount" }, 0] } },
            },
          },
        ])
        .toArray(),
      orders
        .aggregate<{ _id: PaymentStatus; n: number; amount: number }>([
          { $match: inRange },
          { $group: { _id: "$paymentStatus", n: { $sum: 1 }, amount: { $sum: "$total" } } },
        ])
        .toArray(),
      orders
        .aggregate<{ _id: string; n: number; amount: number }>([
          { $match: inRange },
          { $group: { _id: "$paymentMethod", n: { $sum: 1 }, amount: { $sum: "$total" } } },
          { $sort: { amount: -1 } },
        ])
        .toArray(),
      orders
        .aggregate<{ _id: ObjectId; name: string; units: number; revenue: number }>([
          { $match: inRange },
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.productId",
              name: { $first: "$items.name" },
              units: { $sum: "$items.quantity" },
              revenue: { $sum: "$items.lineTotal" },
            },
          },
          { $sort: { revenue: -1 } },
          { $limit: 8 },
        ])
        .toArray(),
      orders
        .aggregate<{ _id: string; n: number; discount: number }>([
          { $match: { ...inRange, promo: { $ne: null } } },
          { $group: { _id: "$promo.code", n: { $sum: 1 }, discount: { $sum: "$discount" } } },
          { $sort: { discount: -1 } },
        ])
        .toArray(),
    ]);

  // Dense daily series (zero-filled) so charts don't skip quiet days.
  const ordersByDay = new Map(dailyOrders.map((d) => [d._id, d]));
  const ledgerByDay = new Map(dailyLedger.map((d) => [d._id, d]));
  const daily: FinanceSummary["daily"] = [];
  for (let t = from.getTime(); t < to.getTime(); t += DAY) {
    const date = ymd(new Date(t));
    daily.push({
      date,
      grossSales: ordersByDay.get(date)?.gross ?? 0,
      orders: ordersByDay.get(date)?.n ?? 0,
      collected: ledgerByDay.get(date)?.collected ?? 0,
      refunded: ledgerByDay.get(date)?.refunded ?? 0,
    });
  }

  const failed = outstandingRows.find((r) => r._id === "failed");
  // Receivable: COD orders not cancelled and not yet paid (cash still with the courier/customer).
  const [cod] = await orders
    .aggregate<{ n: number; amount: number }>([
      { $match: { status: { $ne: "cancelled" }, paymentStatus: "pending", paymentMethod: "cod" } },
      { $group: { _id: null, n: { $sum: 1 }, amount: { $sum: "$total" } } },
    ])
    .toArray();

  return {
    range: { from: fromDay, to: toDay },
    kpis: current,
    previous,
    outstanding: {
      codToCollect: cod?.amount ?? 0,
      codOrders: cod?.n ?? 0,
      failedPayments: failed?.amount ?? 0,
      failedOrders: failed?.n ?? 0,
    },
    daily,
    byPaymentStatus: byPayment.map((r) => ({ status: r._id, orders: r.n, amount: r.amount })),
    byPaymentMethod: byMethod.map((r) => ({ method: r._id, orders: r.n, amount: r.amount })),
    topProducts: top.map((p) => ({ productId: p._id.toHexString(), name: p.name, units: p.units, revenue: p.revenue })),
    promotions: promos.map((p) => ({ code: p._id, orders: p.n, discount: p.discount })),
  };
}

function ledgerFilter(q: Pick<z.output<typeof ledgerQuerySchema>, "type" | "from" | "to" | "q">): Filter<TransactionDoc> {
  const filter: Filter<TransactionDoc> = {};
  if (q.type) filter.type = q.type;
  if (q.from || q.to) {
    filter.createdAt = {
      ...(q.from && { $gte: dayStart(q.from) }),
      ...(q.to && { $lt: dayEndExclusive(q.to) }),
    };
  }
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ orderNumber: rx }, { reference: rx }];
  }
  return filter;
}

async function withActors(rows: TransactionDoc[]): Promise<LedgerEntry[]> {
  const { users } = await collections();
  const ids = [...new Set(rows.map((r) => r.createdBy?.toHexString()).filter(Boolean))].map((id) => new ObjectId(id));
  const names = new Map(
    (ids.length ? await users.find({ _id: { $in: ids } }, { projection: { name: 1 } }).toArray() : []).map((u) => [
      u._id.toHexString(),
      u.name,
    ]),
  );
  return rows.map((r) => ({
    id: r._id.toHexString(),
    type: r.type,
    amount: r.amount,
    currency: r.currency,
    orderId: r.orderId.toHexString(),
    orderNumber: r.orderNumber,
    method: r.method,
    reference: r.reference,
    note: r.note,
    createdBy: r.createdBy
      ? { id: r.createdBy.toHexString(), name: names.get(r.createdBy.toHexString()) ?? "Former staff" }
      : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function listLedger(q: z.output<typeof ledgerQuerySchema>): Promise<LedgerPage> {
  const { transactions } = await collections();
  const filter = ledgerFilter(q);
  const pageFilter: Filter<TransactionDoc> = q.cursor ? { ...filter, _id: { $lt: new ObjectId(q.cursor) } } : filter;
  const [rows, [totals]] = await Promise.all([
    transactions.find(pageFilter).sort({ _id: -1 }).limit(q.limit + 1).toArray(),
    transactions
      .aggregate<{ payments: number; refunds: number; count: number }>([
        { $match: filter },
        {
          $group: {
            _id: null,
            payments: { $sum: { $cond: [{ $eq: ["$type", "payment"] }, "$amount", 0] } },
            refunds: { $sum: { $cond: [{ $eq: ["$type", "refund"] }, { $abs: "$amount" }, 0] } },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);
  const page = rows.slice(0, q.limit);
  return {
    items: await withActors(page),
    nextCursor: rows.length > q.limit ? page.at(-1)!._id.toHexString() : null,
    totals: {
      payments: totals?.payments ?? 0,
      refunds: totals?.refunds ?? 0,
      net: (totals?.payments ?? 0) - (totals?.refunds ?? 0),
      count: totals?.count ?? 0,
    },
  };
}

// ---------------------------------------------------------------- CSV export

/** Neutralise spreadsheet formula injection (=, +, -, @ …) and quote safely. */
function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
const money = (minor: number) => (minor / 100).toFixed(2);

export async function exportCsv(kind: "orders" | "transactions", fromDay: string, toDay: string): Promise<string> {
  const { orders, transactions } = await collections();
  const range = { $gte: dayStart(fromDay), $lt: dayEndExclusive(toDay) };
  if (kind === "orders") {
    const docs = await orders.find({ createdAt: range }).sort({ createdAt: 1 }).limit(50_000).toArray();
    return csv([
      ["order_number", "created_at", "status", "payment_status", "payment_method", "items", "subtotal", "discount", "delivery_fee", "total", "currency", "promo_code", "customer_name", "customer_email"],
      ...docs.map((o) => [
        o.orderNumber,
        o.createdAt.toISOString(),
        o.status,
        o.paymentStatus,
        o.paymentMethod,
        o.items.reduce((n, i) => n + i.quantity, 0),
        money(o.subtotal),
        money(o.discount),
        money(o.deliveryFee),
        money(o.total),
        o.currency,
        o.promo?.code ?? "",
        o.contact.name,
        o.contact.email,
      ]),
    ]);
  }
  const docs = await transactions.find({ createdAt: range }).sort({ createdAt: 1 }).limit(50_000).toArray();
  const entries = await withActors(docs);
  return csv([
    ["created_at", "type", "order_number", "amount", "currency", "method", "reference", "recorded_by", "note"],
    ...entries.map((t) => [t.createdAt, t.type, t.orderNumber, money(t.amount), t.currency, t.method, t.reference ?? "", t.createdBy?.name ?? "payment gateway", t.note ?? ""]),
  ]);
}
