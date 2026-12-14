import type { NextRequest } from "next/server";
import { MongoServerError, ObjectId } from "mongodb";
import { conflict, handler, json, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toPromotion } from "@/lib/server/serialize";
import { promotionInputSchema } from "@/lib/validation";
import type { PromotionDoc } from "@/lib/server/db-types";

export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "promotions:manage");
  const { promotions } = await collections();
  const docs = await promotions.find().sort({ createdAt: -1 }).limit(200).toArray();
  return json(docs.map(toPromotion));
});

export const POST = handler(async (req: NextRequest) => {
  await requirePermission(req, "promotions:manage");
  const input = await parseJson(req, promotionInputSchema);
  const now = new Date();
  const doc: PromotionDoc = {
    _id: new ObjectId(),
    ...input,
    eligibleProductIds: input.eligibleProductIds.map((id) => new ObjectId(id)),
    startsAt: input.startsAt ? new Date(input.startsAt) : null,
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
    redemptionCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const { promotions } = await collections();
  try {
    await promotions.insertOne(doc);
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) throw conflict("duplicate", "That code already exists");
    throw err;
  }
  return json(toPromotion(doc), { status: 201 });
});
