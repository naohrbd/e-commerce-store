import { formatMoney } from "@/lib/format";
import { SITE } from "@/lib/site";
import { getStoreProfile } from "@/lib/server/repos/site-design";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRightIcon } from "lucide-react";
import { getEnv } from "@/env";
import { getProductBySlug } from "@/lib/server/repos/catalog";
import { listProductReviews } from "@/lib/server/repos/reviews";
import { CURRENCY } from "@/lib/shop-config";
import { ProductDetailSkeleton } from "@/components/products/ProductDetailSkeleton";
import { ProductInfoSection } from "@/components/products/ProductInfoSection";
import { ProductRowSkeleton } from "@/components/products/ProductRow";
import { ProductView } from "@/components/products/ProductView";
import { RecentlyViewed } from "@/components/products/RecentlyViewed";
import { RelatedProducts } from "@/components/products/RelatedProducts";
import { ProductReviews } from "@/components/products/reviews/ProductReviews";
import type { ProductCard, ProductDetail, ReviewPage } from "@/types";

type Props = { params: Promise<{ slug: string }> };

/**
 * Link-preview image: ask the image CDN for a 1200×630 crop so WhatsApp /
 * Facebook show a large, correctly framed card (and stay under their size
 * limits). Other hosts are passed through unchanged.
 */
function shareImageUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname === "images.unsplash.com") {
      u.searchParams.set("w", "1200");
      u.searchParams.set("h", "630");
      u.searchParams.set("fit", "crop");
      u.searchParams.set("q", "80");
      u.searchParams.set("fm", "jpg");
      return u.toString();
    }
    if (u.hostname === "res.cloudinary.com" && u.pathname.includes("/image/upload/")) {
      u.pathname = u.pathname.replace("/image/upload/", "/image/upload/c_fill,w_1200,h_630,q_auto,f_jpg/");
      return u.toString();
    }
  } catch {
    // fall through
  }
  return url;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  // Cached ("use cache"), so this and the page share one lookup.
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };

  const price = formatMoney(product.minPrice);
  const description =
    summarize(product.description) || `${product.name} by ${product.brand}.`;
  // Lead with what people care about in a chat preview: brand, price, availability.
  const previewDescription = `${product.brand} · ${price}${product.discountPercent ? ` (−${product.discountPercent}%)` : ""} · ${
    product.inStock ? "In stock" : "Out of stock"
  } · Cash on Delivery. ${description}`.slice(0, 300);
  const image = product.images[0] ?? product.image;
  const ogImage = image ? [{ url: shareImageUrl(image.url), width: 1200, height: 630, alt: image.alt || product.name }] : undefined;
  return {
    title: `${product.name} — ${price}`,
    description: previewDescription,
    keywords: [product.name, product.brand, product.category, product.subcategory, ...product.tags].filter(
      (k): k is string => Boolean(k),
    ),
    alternates: { canonical: `/products/${product.slug}` },
    // A page's openGraph replaces the root's, so repeat siteName/locale here.
    openGraph: {
      type: "website",
      siteName: (await getStoreProfile()).name,
      locale: SITE.locale,
      title: `${product.name} — ${price}`,
      description: previewDescription,
      url: `/products/${product.slug}`,
      images: ogImage,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: `${product.name} — ${price}`,
      description: previewDescription,
      images: ogImage?.map((i) => i.url),
    },
    // Product price tags read by Facebook / WhatsApp / Pinterest previews.
    other: {
      "product:price:amount": (product.minPrice / 100).toFixed(2),
      "product:price:currency": SITE.currency,
      "product:availability": product.inStock ? "in stock" : "out of stock",
      "product:brand": product.brand,
    },
  };
}

export default function ProductPage({ params }: Props) {
  // params are runtime data under Cache Components → read them inside Suspense.
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      {params.then(({ slug }) => (
        <ProductContent slug={slug} />
      ))}
    </Suspense>
  );
}

async function ProductContent({ slug }: { slug: string }) {
  // Reviews are an uncached, request-time read (the product itself is cached).
  await connection();
  // Reviews are live request-time data (not cached); start the query in
  // parallel with the cached product lookup. A failure only hides the SSR list.
  const reviewsPromise = listProductReviews(slug, {
    sort: "newest",
    limit: 10,
    rating: undefined,
    cursor: undefined,
  }).catch((): ReviewPage | null => null);
  const [product, reviews] = await Promise.all([getProductBySlug(slug), reviewsPromise]);
  if (!product) notFound();

  return (
    <div className="pb-10">
      <script
        type="application/ld+json"
        // Escape `<` so product text can never close the script tag (XSS).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product, reviews)).replace(/</g, "\\u003c") }}
      />

      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground sm:mb-6">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/products" className="hover:text-foreground hover:underline">
              Shop
            </Link>
          </li>
          <li aria-hidden>
            <ChevronRightIcon className="size-3.5" />
          </li>
          <li>
            <Link
              href={`/products?category=${encodeURIComponent(product.category)}`}
              className="hover:text-foreground hover:underline"
            >
              {product.category}
            </Link>
          </li>
          {product.subcategory && (
            <>
              <li aria-hidden>
                <ChevronRightIcon className="size-3.5" />
              </li>
              <li>
                <Link
                  href={`/products?category=${encodeURIComponent(product.category)}&subcategory=${encodeURIComponent(product.subcategory)}`}
                  className="hover:text-foreground hover:underline"
                >
                  {product.subcategory}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden className="max-sm:hidden">
            <ChevronRightIcon className="size-3.5" />
          </li>
          <li aria-current="page" className="max-w-[16rem] truncate text-foreground max-sm:hidden">
            {product.name}
          </li>
        </ol>
      </nav>

      {/* Keyed so variant selection never leaks between products. */}
      <ProductView key={product.id} product={product} />

      <div className="max-lg:surface mt-8 grid grid-cols-[minmax(0,1fr)] max-lg:rounded-2xl max-lg:px-4 lg:mt-14 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8">
        <ProductInfoSection title="Description" defaultOpen>
          <div className="grid gap-3 leading-relaxed whitespace-pre-line text-foreground/85">{product.description}</div>
          {product.tags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tags">
              {product.tags.map((t) => (
                <li key={t} className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                  {t}
                </li>
              ))}
            </ul>
          )}
        </ProductInfoSection>

        {(product.specifications.length > 0 || product.shippingInfo) && (
          <div className="grid content-start max-lg:divide-y max-lg:divide-border max-lg:border-t max-lg:border-border lg:gap-8">
            {product.specifications.length > 0 && (
              <ProductInfoSection title="Specifications">
                <table className="w-full text-sm">
                  <tbody>
                    {product.specifications.map((spec, i) => (
                      <tr key={`${spec.label}-${i}`} className="border-b border-border/70 last:border-0">
                        <th scope="row" className="py-2.5 pr-4 text-left align-top font-medium text-muted-foreground">
                          {spec.label}
                        </th>
                        <td className="py-2.5">{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ProductInfoSection>
            )}
            {product.shippingInfo && (
              <ProductInfoSection title="Shipping & delivery">
                <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/85">{product.shippingInfo}</p>
              </ProductInfoSection>
            )}
          </div>
        )}
      </div>

      <ProductReviews slug={product.slug} productName={product.name} initial={reviews} />

      <Suspense fallback={<ProductRowSkeleton title="You may also like" />}>
        <RelatedProducts productId={product.id} category={product.category} />
      </Suspense>

      <RecentlyViewed current={toCard(product)} />
    </div>
  );
}

/** Only the public card fields go into recently-viewed (it's persisted client-side). */
function toCard(p: ProductDetail): ProductCard {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    image: p.image,
    minPrice: p.minPrice,
    compareAtPrice: p.compareAtPrice,
    discountPercent: p.discountPercent,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    inStock: p.inStock,
    badges: p.badges,
    colors: p.colors,
    sizes: p.sizes,
  };
}

function summarize(text: string, max = 160) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

function productJsonLd(product: ProductDetail, reviews: ReviewPage | null) {
  const url = new URL(`/products/${product.slug}`, getEnv().APP_URL).toString();
  const toBdt = (minor: number) => (minor / 100).toFixed(2);
  const availability = (inStock: boolean) =>
    inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const prices = product.variants.map((v) => v.price);

  const offers =
    product.variants.length > 1
      ? {
          "@type": "AggregateOffer",
          priceCurrency: CURRENCY,
          lowPrice: toBdt(Math.min(...prices)),
          highPrice: toBdt(Math.max(...prices)),
          offerCount: product.variants.length,
          availability: availability(product.inStock),
          url,
        }
      : {
          "@type": "Offer",
          priceCurrency: CURRENCY,
          price: toBdt(product.variants[0]?.price ?? product.minPrice),
          availability: availability(product.inStock),
          itemCondition: "https://schema.org/NewCondition",
          url,
        };

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: summarize(product.description, 500),
    image: product.images.map((i) => i.url),
    sku: product.variants.length === 1 ? product.variants[0]!.sku : undefined,
    brand: { "@type": "Brand", name: product.brand },
    category: product.subcategory ? `${product.category} > ${product.subcategory}` : product.category,
    url,
    offers,
    // Google rejects aggregateRating with zero reviews, so omit both when empty.
    ...(reviews && reviews.summary.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: reviews.summary.average.toFixed(1),
            reviewCount: reviews.summary.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.items.slice(0, 5).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.authorName },
            datePublished: r.createdAt.slice(0, 10),
            name: r.title ?? undefined,
            reviewBody: r.body,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }
      : {}),
  };
}
