import { connection } from "next/server";
import { handler, json } from "@/lib/server/http";
import { getFacets } from "@/lib/server/repos/catalog";

/** GET /api/products/facets — filter options for the catalog sidebar. */
export const GET = handler(async () => {
  // Render at request time (not at build) so builds never need the database;
  // getFacets() itself is cached, and the response is edge-cacheable.
  await connection();
  return json(await getFacets(), { cache: "public" });
});
