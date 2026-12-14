import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { requirePermission } from "@/lib/server/auth";
import { listUsers } from "@/lib/server/repos/admin-users";
import { adminUserQuerySchema } from "@/lib/validation";

/** GET /api/admin/users — personal data, so admins only (users:read). */
export const GET = handler(async (req: NextRequest) => {
  await requirePermission(req, "users:read");
  return json(await listUsers(parseQuery(req, adminUserQuerySchema)));
});
