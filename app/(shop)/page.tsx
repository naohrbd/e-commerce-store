import { Suspense } from "react";
import type { Metadata } from "next";
import { getFacets } from "@/lib/server/repos/catalog";
import { getHomeLayout, getStoreProfile } from "@/lib/server/repos/site-design";
import type { StoreProfile } from "@/lib/validation";
import type { HomeSection } from "@/lib/validation";
import { SECTION_META } from "@/lib/home-sections";
import { ProductRowSkeleton } from "@/components/products/ProductRow";
import { CatalogSection } from "@/components/products/ServerCatalog";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { HeroSlider } from "@/components/home/HeroSlider";
import { HeroBanner } from "@/components/home/HeroBanner";
import { FeatureStrip } from "@/components/home/FeatureStrip";
import { FeaturedCategories, FeaturedCategoriesSkeleton } from "@/components/home/FeaturedCategories";
import { ProductShowcase } from "@/components/home/ProductShowcase";
import { absoluteUrl, SITE } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreProfile();
  return {
    title: { absolute: store.shareTitle || `${store.name} — Shop clothing, footwear & accessories online in Bangladesh` },
    description: store.description || SITE.description,
    alternates: { canonical: "/" },
  };
}

/** Organization + WebSite (with sitelinks search box) structured data. */
function SiteJsonLd({ store }: { store: StoreProfile }) {
  const sameAs = Object.values(store.social).filter(Boolean);
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: store.name,
      url: absoluteUrl("/"),
      logo: absoluteUrl(store.logoUrl || store.iconUrl || "/opengraph-image"),
      ...(store.email && { email: store.email }),
      ...(store.phone && { telephone: store.phone }),
      ...(store.address && { address: { "@type": "PostalAddress", streetAddress: store.address, addressCountry: "BD" } }),
      ...(sameAs.length && { sameAs }),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: store.name,
      url: absoluteUrl("/"),
      inLanguage: SITE.language,
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/products")}?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
  return (
    <script
      type="application/ld+json"
      // Escape "<" so product text can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/**
 * The admin-designed home page (see /admin/design/home): sections in the
 * saved order, hidden ones skipped. Layout and section data are cached, so
 * the page is part of the static shell; only the catalogue (when shown)
 * streams per request. Search and filtered URLs live on /products — old
 * "/?q=…" links are redirected there by proxy.ts.
 */
export default async function HomePage() {
  const [layout, facets, store] = await Promise.all([getHomeLayout(), getFacets().catch(() => null), getStoreProfile()]);
  const colorHex = facets?.colorHex;
  const visible = layout.sections.filter((s) => s.enabled);

  return (
    <div className="pb-6">
      <SiteJsonLd store={store} />
      <h1 className="sr-only">
        {store.tagline ? `${store.name}: ${store.tagline}` : store.name}
      </h1>
      {visible.map((section, i) => (
        <div key={section.type} className={sectionSpacing(i, visible[i - 1]?.type)}>
          <HomeSectionView section={section} colorHex={colorHex} first={i === 0} />
        </div>
      ))}
    </div>
  );
}

function sectionSpacing(index: number, previous: HomeSection["type"] | undefined) {
  if (index === 0) return undefined;
  // The announcement strip hugs the header, so the next section only needs a small gap.
  return previous === "announcement" ? "mt-6" : "mt-12 sm:mt-16";
}

function HomeSectionView({
  section,
  colorHex,
  first,
}: {
  section: HomeSection;
  colorHex?: Record<string, string>;
  first: boolean;
}) {
  switch (section.type) {
    case "announcement":
      return <AnnouncementBar {...section} edgeToEdge={first} />;
    case "slider":
      return <HeroSlider {...section} />;
    case "hero":
      return <HeroBanner {...section} />;
    case "features":
      return <FeatureStrip {...section} />;
    case "categories":
      return (
        <Suspense fallback={<FeaturedCategoriesSkeleton />}>
          <FeaturedCategories {...section} />
        </Suspense>
      );
    case "bestsellers":
    case "new_arrivals":
    case "on_sale":
      return (
        <Suspense fallback={<ProductRowSkeleton title={section.heading || SECTION_META[section.type].label} className="" />}>
          <ProductShowcase {...section} colorHex={colorHex} />
        </Suspense>
      );
    case "catalog":
      // Unfiltered preview; changing a filter continues on /products.
      return (
        <CatalogSection
          heading={section.heading || SECTION_META.catalog.label}
          subheading={section.subheading}
          usp={new URLSearchParams()}
          headingLevel="h2"
          resultsPath="/products"
        />
      );
  }
}
