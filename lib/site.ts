/**
 * Public identity of the storefront, used for SEO metadata, Open Graph link
 * previews, JSON-LD, robots.txt and sitemap.xml. No secrets here — safe for
 * server code that runs at build time (metadata) without full env validation.
 */
export const SITE = {
  name: "Storefront",
  tagline: "Shop the latest",
  description:
    "Shop clothing, footwear and accessories online in Bangladesh. Fresh arrivals, best sellers and deals with fast delivery and Cash on Delivery nationwide.",
  locale: "en_BD",
  language: "en-BD",
  currency: "BDT",
  keywords: ["online shopping Bangladesh", "clothing", "fashion", "footwear", "accessories", "cash on delivery"],
} as const;

/**
 * The public origin of this deployment (no trailing slash):
 *  - Vercel preview deployments → their own URL
 *  - APP_URL (from .env.development / .env.production / dashboard)
 *  - Vercel's production domain as a fallback
 *  - localhost otherwise
 * env.ts applies the same rules and additionally rejects a missing/insecure
 * URL in production.
 */
type UrlEnv = { APP_URL?: string; VERCEL_ENV?: string; VERCEL_URL?: string; VERCEL_PROJECT_PRODUCTION_URL?: string };

export function resolveSiteUrl(env: UrlEnv = process.env as UrlEnv): string {
  if (env.VERCEL_ENV === "preview" && env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  if (env.APP_URL) return new URL(env.APP_URL).origin;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const siteUrl = () => resolveSiteUrl();
export const absoluteUrl = (path: string) => new URL(path, resolveSiteUrl()).toString();
