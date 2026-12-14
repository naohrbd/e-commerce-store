import "server-only";
import { ObjectId } from "mongodb";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getEnv } from "@/env";
import { collections } from "@/lib/server/mongodb";
import type { UserDoc } from "@/lib/server/db-types";

/**
 * Creates or updates the user record from a *verified* Firebase token.
 * Identity comes only from the decoded token — never from the request body.
 * The display name is user-editable, so it's only seeded on first sign-in.
 */
export async function upsertUserFromFirebase(decoded: DecodedIdToken): Promise<UserDoc> {
  const { users } = await collections();
  const now = new Date();
  const email = decoded.email!.toLowerCase();
  const isAdminEmail = getEnv().ADMIN_EMAILS.includes(email);

  const user = await users.findOneAndUpdate(
    { firebaseUid: decoded.uid },
    {
      $set: {
        email,
        photoURL: typeof decoded.picture === "string" ? decoded.picture : null,
        lastLoginAt: now,
        updatedAt: now,
        ...(isAdminEmail ? { role: "admin" as const } : {}),
      },
      $setOnInsert: {
        _id: new ObjectId(),
        name: (typeof decoded.name === "string" && decoded.name) || email.split("@")[0]!,
        phone: null,
        addresses: [],
        disabled: false,
        createdAt: now,
        ...(isAdminEmail ? {} : { role: "customer" as const }),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  return user!;
}
