import type { MetadataRoute } from "next";
import { absoluteUrl, siteUrl } from "@/lib/site";

/** robots.txt — index the storefront, keep private/utility routes out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/cart", "/checkout", "/profile", "/login"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: siteUrl(),
  };
}
