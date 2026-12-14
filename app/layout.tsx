import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import StoreProvider from "@/redux/StoreProvider";
import { SITE, siteUrl } from "@/lib/site";
import { Toaster } from "@/components/layout/Toaster";
import { THEMES, themeStylesheet } from "@/lib/themes";
import { getStoreProfile, getThemeId } from "@/lib/server/repos/site-design";
import { keywordsOf, publicStoreInfo, shareTitleOf } from "@/lib/store-profile";
import { StoreInfoProvider } from "@/components/common/StoreInfo";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/**
 * Site-wide SEO defaults, from the admin's store profile (cached).
 * `metadataBase` turns every relative URL below (and in child pages) into an
 * absolute one — required for link previews: WhatsApp, Facebook, X, Slack etc.
 * ignore relative og:image URLs. The default share image comes from
 * app/opengraph-image.tsx.
 */
export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreProfile();
  const title = shareTitleOf(store);
  const description = store.description || SITE.description;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s · ${store.name}` },
    description,
    applicationName: store.name,
    keywords: keywordsOf(store),
    alternates: { canonical: "/" },
    // An uploaded square icon replaces the default favicon.
    ...(store.iconUrl && { icons: { icon: store.iconUrl, apple: store.iconUrl } }),
    openGraph: {
      type: "website",
      siteName: store.name,
      locale: SITE.locale,
      url: "/",
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
    formatDetection: { telephone: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEMES[await getThemeId()].metaColor };
}

/** Every theme's tokens; static (from lib/themes.ts), so it's part of the prerendered shell. */
const THEME_CSS = themeStylesheet();

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Cached, admin-chosen theme (see /admin/design/themes). Rendered on <html>
  // so the first paint already uses it — no flash of the default colours.
  const [themeId, store] = await Promise.all([getThemeId(), getStoreProfile()]);
  return (
    <html
      lang={SITE.language}
      data-theme={themeId}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <style id="site-themes" dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        {/* Shared by the storefront (app/(shop)) and the admin panel (app/admin),
            which each provide their own chrome. */}
        <StoreProvider>
          <StoreInfoProvider value={publicStoreInfo(store)}>
            {children}
            <Toaster />
          </StoreInfoProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
