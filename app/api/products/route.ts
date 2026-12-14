import type { NextRequest } from "next/server";
import { handler, json, parseQuery } from "@/lib/server/http";
import { listProducts } from "@/lib/server/repos/catalog";
import { productListQuerySchema } from "@/lib/validation";

/** GET /api/products — public, cursor-paginated catalog listing. */
export const GET = handler(async (req: NextRequest) => {
  const query = parseQuery(req, productListQuerySchema);
  return json(await listProducts(query), { cache: "public" });
});
