import { handler, json, notFound, parseJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { normaliseDefault } from "@/lib/server/addresses";
import { toUserProfile } from "@/lib/server/serialize";
import { addressInputSchema, objectId } from "@/lib/validation";

type Ctx = RouteContext<"/api/profile/addresses/[id]">;

/** PATCH /api/profile/addresses/:id — replace an address / make it default. */
export const PATCH = handler<Ctx>(async (req, ctx) => {
  const { user } = await requireUser(req);
  const id = objectId.parse((await ctx.params).id);
  const input = await parseJson(req, addressInputSchema);
  if (!user.addresses.some((a) => a.id === id)) throw notFound("Address not found");

  const addresses = normaliseDefault(
    user.addresses.map((a) => (a.id === id ? { ...input, id } : a)),
    input.isDefault ? id : undefined,
  );
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { addresses, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return json(toUserProfile(updated!));
});

/** DELETE /api/profile/addresses/:id */
export const DELETE = handler<Ctx>(async (req, ctx) => {
  const { user } = await requireUser(req);
  const id = objectId.parse((await ctx.params).id);
  const addresses = normaliseDefault(user.addresses.filter((a) => a.id !== id));
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { addresses, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return json(toUserProfile(updated!));
});
