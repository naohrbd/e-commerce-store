import { Suspense } from "react";
import { connection } from "next/server";
import { Catalog, type InitialCatalogPage } from "@/components/products/Catalog";
import { CatalogSkeleton } from "@/components/products/CatalogSkeleton";
import { catalogQueryString, parseCatalogParams, toProductSearchParams } from "@/components/products/catalog-params";
import { getFacets, listProducts } from "@/lib/server/repos/catalog";
import { productListQuerySchema } from "@/lib/validation";
import { absoluteUrl } from "@/lib/site";

/** Next's searchParams object → URLSearchParams (first value of repeated keys). */
export function toUrlSearchParams(raw: Record<string, string | string[] | undefined>): URLSearchParams {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") usp.set(key, value);
    else if (Array.isArray(value) && value[0] !== undefined) usp.set(key, value[0]);
  }
  return usp;
}

/**
 * The "All products" catalogue: heading plus search, filters, sort and
 * infinite results. Lives at /products and, when the admin shows it, on the
 * home page too (where filtering continues on /products — see resultsPath).
 */
export function CatalogSection({
  heading,
  subheading,
  usp,
  headingLevel: Heading,
  resultsPath,
}: {
  heading: string;
  subheading?: string;
  usp: URLSearchParams;
  headingLevel: "h1" | "h2";
  resultsPath?: string;
}) {
  return (
    <section id="catalog" aria-labelledby="catalog-heading" className="scroll-mt-24">
      <header className="mb-6 grid gap-1">
        <Heading id="catalog-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          {heading}
        </Heading>
        {subheading && <p className="text-sm text-muted-foreground sm:text-base">{subheading}</p>}
      </header>
      <Suspense fallback={<CatalogSkeleton />}>
        <ServerRenderedCatalog usp={usp} resultsPath={resultsPath} />
      </Suspense>
    </section>
  );
}

/**
 * Server-renders the first page of results for the URL's filters, so search
 * engines and link-preview bots see real products in the HTML. The client
 * catalog hydrates from this data and takes over (filters, infinite scroll).
 */
async function ServerRenderedCatalog({ usp, resultsPath }: { usp: URLSearchParams; resultsPath?: string }) {
  // Uncached DB read below: opt this subtree into request-time rendering so the
  // prerender (static shell) stops here instead of running the query.
  await connection();
  const params = parseCatalogParams(usp);

  let initial: InitialCatalogPage | null = null;
  // Cached ("use cache") facets: only the colour → hex map is needed here, for
  // the product-card swatches. Fetched alongside the first page.
  const [pageResult, facetsResult] = await Promise.allSettled([
    listProducts(productListQuerySchema.parse(toProductSearchParams(params))),
    getFacets(),
  ]);
  if (pageResult.status === "fulfilled") {
    initial = { key: catalogQueryString(params), page: pageResult.value };
  } else {
    // Never fail the page over this — the client simply fetches on mount.
    console.error("[catalog] server render failed", pageResult.reason);
  }
  const colorHex = facetsResult.status === "fulfilled" ? facetsResult.value.colorHex : undefined;

  return (
    <>
      {initial && initial.page.items.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              itemListElement: initial.page.items.map((p, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: absoluteUrl(`/products/${p.slug}`),
                name: p.name,
              })),
            }).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Catalog initial={initial} colorHex={colorHex} resultsPath={resultsPath} />
    </>
  );
}
