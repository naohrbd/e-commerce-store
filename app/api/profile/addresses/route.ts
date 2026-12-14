import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { conflict, handler, json, parseJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { normaliseDefault } from "@/lib/server/addresses";
import { toUserProfile } from "@/lib/server/serialize";
import { addressInputSchema } from "@/lib/validation";

const MAX_ADDRESSES = 10;

/** POST /api/profile/addresses — add a saved address. */
export const POST = handler(async (req: NextRequest) => {
  const { user } = await requireUser(req);
  const input = await parseJson(req, addressInputSchema);
  if (user.addresses.length >= MAX_ADDRESSES) throw conflict("limit", `You can save up to ${MAX_ADDRESSES} addresses`);

  const id = new ObjectId().toHexString();
  const addresses = normaliseDefault(
    [...user.addresses, { ...input, id }],
    input.isDefault ? id : undefined,
  );
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { addresses, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return json(toUserProfile(updated!), { status: 201 });
});
