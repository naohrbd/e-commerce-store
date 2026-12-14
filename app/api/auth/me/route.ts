import type { NextRequest } from "next/server";
import { handler, json } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { toSessionUser } from "@/lib/server/serialize";

/** GET /api/auth/me — the current user, straight from the database. */
export const GET = handler(async (req: NextRequest) => {
  const { user } = await requireUser(req);
  return json(toSessionUser(user));
});
