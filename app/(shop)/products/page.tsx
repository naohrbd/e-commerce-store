import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogSkeleton } from "@/components/products/CatalogSkeleton";
import { CatalogSection, toUrlSearchParams } from "@/components/products/ServerCatalog";
import { getHomeLayout, getStoreProfile } from "@/lib/server/repos/site-design";
import { DEFAULT_SECTIONS, SECTION_META } from "@/lib/home-sections";

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreProfile();
  return {
    title: "All products",
    description: `Shop every product at ${store.name}: search, filter by category, brand, colour, size and price.`,
    // Filtered views are variations of this page, not separate pages.
    alternates: { canonical: "/products" },
  };
}

/**
 * The full catalogue ("All products"), always available here — even when the
 * admin hides it from the home page. Heading and text come from the home
 * page's "All products" section so they're edited in one place.
 */
export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <div className="pb-6">
      {/* The URL's filters are request data, so the catalogue streams in below the static shell. */}
      <Suspense fallback={<CatalogSkeleton />}>
        <ProductsCatalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductsCatalog({ searchParams }: { searchParams: PageProps<"/products">["searchParams"] }) {
  const [raw, layout] = await Promise.all([searchParams, getHomeLayout()]);
  const section = layout.sections.find((s) => s.type === "catalog") ?? DEFAULT_SECTIONS.catalog;
  return (
    <CatalogSection
      heading={section.heading || SECTION_META.catalog.label}
      subheading={section.subheading}
      usp={toUrlSearchParams(raw)}
      headingLevel="h1"
    />
  );
}
