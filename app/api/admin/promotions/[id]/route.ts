import type { NextRequest } from "next/server";
import { MongoServerError, ObjectId } from "mongodb";
import { conflict, handler, json, notFound, parseJson } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toPromotion } from "@/lib/server/serialize";
import { objectId, promotionInputSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/admin/promotions/[id]">;

/** PATCH /api/admin/promotions/:id — full replacement of editable fields. */
export const PATCH = handler<Ctx>(async (req: NextRequest, ctx) => {
  await requirePermission(req, "promotions:manage");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  const input = await parseJson(req, promotionInputSchema);
  const { promotions } = await collections();
  try {
    const updated = await promotions.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          ...input,
          eligibleProductIds: input.eligibleProductIds.map((p) => new ObjectId(p)),
          startsAt: input.startsAt ? new Date(input.startsAt) : null,
          endsAt: input.endsAt ? new Date(input.endsAt) : null,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );
    if (!updated) throw notFound("Promotion not found");
    return json(toPromotion(updated));
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) throw conflict("duplicate", "That code already exists");
    throw err;
  }
});

/** DELETE — deactivates instead of deleting so redemption history stays intact. */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  await requirePermission(req, "promotions:manage");
  const id = new ObjectId(objectId.parse((await ctx.params).id));
  const { promotions } = await collections();
  const res = await promotions.updateOne({ _id: id }, { $set: { isActive: false, updatedAt: new Date() } });
  if (res.matchedCount === 0) throw notFound("Promotion not found");
  return json({ ok: true });
});
