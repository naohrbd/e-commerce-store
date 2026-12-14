import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { getEnv } from "@/env";
import { collections } from "@/lib/server/mongodb";
import { conflict, notFound } from "@/lib/server/http";
import { revokeAllSessions } from "@/lib/server/session";
import { ROLES, type Role } from "@/lib/permissions";
import type { UserDoc } from "@/lib/server/db-types";
import type { AdminUser, AdminUserList } from "@/types";
import type { AdminUserUpdate, adminUserQuerySchema } from "@/lib/validation";
import type { z } from "zod";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isOwner = (u: Pick<UserDoc, "email">) => getEnv().ADMIN_EMAILS.includes(u.email.toLowerCase());

export async function listUsers(q: z.output<typeof adminUserQuerySchema>): Promise<AdminUserList> {
  const { users } = await collections();
  const base: Filter<UserDoc> = {};
  if (q.status) base.disabled = q.status === "disabled";
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), "i");
    base.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  const filter: Filter<UserDoc> = { ...base, ...(q.role && { role: q.role }) };
  if (q.cursor) filter._id = { $lt: new ObjectId(q.cursor) };

  const [rows, roleCounts] = await Promise.all([
    users
      .aggregate<UserDoc & { orderCount: number; totalSpent: number }>([
        { $match: filter },
        { $sort: { _id: -1 } },
        { $limit: q.limit + 1 },
        {
          $lookup: {
            from: "orders",
            let: { uid: "$_id" },
            pipeline: [
              { $match: { $expr: { $eq: ["$userId", "$$uid"] }, status: { $ne: "cancelled" } } },
              { $group: { _id: null, n: { $sum: 1 }, spent: { $sum: "$total" } } },
            ],
            as: "stats",
          },
        },
        {
          $addFields: {
            orderCount: { $ifNull: [{ $first: "$stats.n" }, 0] },
            totalSpent: { $ifNull: [{ $first: "$stats.spent" }, 0] },
          },
        },
      ])
      .toArray(),
    // Counts ignore the role filter so the role tabs always show their totals.
    users.aggregate<{ _id: Role; n: number }>([{ $match: base }, { $group: { _id: "$role", n: { $sum: 1 } } }]).toArray(),
  ]);

  const page = rows.slice(0, q.limit);
  const counts = Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Role, number>;
  for (const c of roleCounts) counts[c._id] = c.n;

  return {
    items: page.map((u) => toAdminUser(u, u.orderCount, u.totalSpent)),
    nextCursor: rows.length > q.limit ? page.at(-1)!._id.toHexString() : null,
    counts: { ...counts, all: Object.values(counts).reduce((a, b) => a + b, 0) },
  };
}

function toAdminUser(u: UserDoc, orderCount: number, totalSpent: number): AdminUser {
  return {
    id: u._id.toHexString(),
    name: u.name,
    email: u.email,
    photoURL: u.photoURL,
    phone: u.phone,
    role: u.role,
    disabled: u.disabled,
    isOwner: isOwner(u),
    orderCount,
    totalSpent,
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  };
}

/**
 * Role / status changes, with guard rails:
 *  - you can't change your own account (no accidental self-lockout)
 *  - owners (ADMIN_EMAILS) can't be demoted or disabled from the UI
 *  - the last active admin can't be demoted or disabled
 * Disabling revokes every session, so the person is signed out everywhere at once.
 */
export async function updateUser(actor: UserDoc, id: ObjectId, update: AdminUserUpdate): Promise<AdminUser> {
  const { users, orders } = await collections();
  if (actor._id.equals(id)) throw conflict("self_change", "You can't change your own role or status.");

  const target = await users.findOne({ _id: id });
  if (!target) throw notFound("User not found");
  if (isOwner(target)) {
    throw conflict("owner_locked", "This account is an owner (ADMIN_EMAILS). Change it in the server config instead.");
  }

  const losingAdmin =
    target.role === "admin" && !target.disabled && ((update.role && update.role !== "admin") || update.disabled === true);
  if (losingAdmin) {
    const activeAdmins = await users.countDocuments({ role: "admin", disabled: false });
    if (activeAdmins <= 1) throw conflict("last_admin", "There must be at least one active admin.");
  }

  const updated = await users.findOneAndUpdate(
    { _id: id },
    {
      $set: {
        ...(update.role && { role: update.role }),
        ...(update.disabled !== undefined && { disabled: update.disabled }),
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (update.disabled === true) await revokeAllSessions(id, "disabled_by_admin");

  const [stats] = await orders
    .aggregate<{ n: number; spent: number }>([
      { $match: { userId: id, status: { $ne: "cancelled" } } },
      { $group: { _id: null, n: { $sum: 1 }, spent: { $sum: "$total" } } },
    ])
    .toArray();
  return toAdminUser(updated!, stats?.n ?? 0, stats?.spent ?? 0);
}
