import type { NextRequest } from "next/server";
import { handler, json, notFound } from "@/lib/server/http";
import { getProductBySlug } from "@/lib/server/repos/catalog";

/** GET /api/products/:slug — public product detail with active variants & stock. */
export const GET = handler<RouteContext<"/api/products/[slug]">>(async (_req: NextRequest, ctx) => {
  const { slug } = await ctx.params;
  const product = await getProductBySlug(slug);
  if (!product) throw notFound("Product not found");
  return json(product, { cache: "public" });
});
