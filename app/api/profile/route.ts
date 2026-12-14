import type { NextRequest } from "next/server";
import { handler, json, parseJson } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { collections } from "@/lib/server/mongodb";
import { toUserProfile } from "@/lib/server/serialize";
import { profileUpdateSchema } from "@/lib/validation";

/** GET /api/profile */
export const GET = handler(async (req: NextRequest) => {
  const { user } = await requireUser(req);
  return json(toUserProfile(user));
});

/** PATCH /api/profile — only whitelisted fields; email/role/uid are not editable. */
export const PATCH = handler(async (req: NextRequest) => {
  const { user } = await requireUser(req);
  const input = await parseJson(req, profileUpdateSchema);
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { name: input.name, phone: input.phone || null, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return json(toUserProfile(updated!));
});
