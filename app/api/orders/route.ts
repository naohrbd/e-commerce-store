import type { NextRequest } from "next/server";
import { ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { badRequest, handler, json, parseQuery } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toOrderSummary } from "@/lib/server/serialize";
import type { OrderDoc } from "@/lib/server/db-types";

const querySchema = z.object({
  cursor: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/** GET /api/orders — the caller's order history (newest first, cursor by _id). */
export const GET = handler(async (req: NextRequest) => {
  const { auth } = await requireUser(req); // also rejects disabled accounts immediately
  const { cursor, limit } = parseQuery(req, querySchema);
  if (cursor && !ObjectId.isValid(cursor)) throw badRequest("Invalid cursor");

  const { orders } = await collections();
  const filter: Filter<OrderDoc> = { userId: auth.userObjectId };
  if (cursor) filter._id = { $lt: new ObjectId(cursor) };
  const docs = await orders.find(filter).sort({ _id: -1 }).limit(limit + 1).toArray();
  const page = docs.slice(0, limit);
  return json({
    items: page.map(toOrderSummary),
    nextCursor: docs.length > limit ? page.at(-1)!._id.toHexString() : null,
  });
});
